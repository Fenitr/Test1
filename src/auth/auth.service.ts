import { Injectable, BadRequestException, UnauthorizedException, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { UsersService } from '../users/users.service';
import { JwtService } from '@nestjs/jwt';
import { generateOtpCode, hashData, compareHash } from '../common/utils';
import * as bcrypt from 'bcryptjs';
import { add, isBefore } from 'date-fns';

@Injectable()
export class AuthService {
  constructor(
    private prisma: PrismaService,
    public usersService: UsersService,
    private jwtService: JwtService,
  ) {}

  // Send OTP (simulate SMS sending)
  async sendOtp(phone: string, purpose: 'REGISTER' | 'LOGIN') {
    const code = generateOtpCode();
    const expiresAt = add(new Date(), { minutes: 5 });

    await this.prisma.otp.create({
      data: {
        phone,
        code,
        purpose,
        expiresAt,
      },
    });

    // NOTE: integrate real SMS provider here (Twilio, etc.)
    // For dev we just return the code
    return { phone, code, expiresAt };
  }

  async socialLogin(user: { provider: string; providerId: string; email?: string; name?: string }) {
    let dbUser = await this.prisma.user.findFirst({
      where: { 
        OR: [
          { email: user.email },
          { googleId: user.provider === 'google' ? user.providerId : undefined },
          { facebookId: user.provider === 'facebook' ? user.providerId : undefined },
          { twitterId: user.provider === 'twitter' ? user.providerId : undefined },
        ],
      },
    });

    if (!dbUser) {
      dbUser = await this.prisma.user.create({
        data: {
          email: user.email,
          name: user.name,
          role: 'ACHETEUR', // ou VENDEUR par défaut
          googleId: user.provider === 'google' ? user.providerId : undefined,
          facebookId: user.provider === 'facebook' ? user.providerId : undefined,
          twitterId: user.provider === 'twitter' ? user.providerId : undefined,
          isPhoneVerified: true, // pas besoin de phone verification pour social login
        },
      });
    }

    return this.createSessionAndReturnTokens(dbUser.id);
  }

  async verifyOtp(phone: string, code: string, purpose: 'REGISTER' | 'LOGIN') {
    const otp = await this.prisma.otp.findFirst({
      where: { phone, code, purpose, used: false },
      orderBy: { expiresAt: 'desc' },
    });
    if (!otp) throw new BadRequestException('Invalid OTP');
    if (isBefore(otp.expiresAt, new Date())) throw new BadRequestException('OTP expired');

    await this.prisma.otp.update({ where: { id: otp.id }, data: { used: true } });

    // If register purpose: if user exists -> mark verified, else ask to create user
    const user = await this.usersService.findByPhone(phone);
    return { user, otp };
  }

  // Create user after OTP verified (flow: register -> send otp -> verify otp -> create user)
  async createUserAfterOtp(phone: string, password: string, role: string) {
    const user = await this.usersService.createUser(phone, password, role as any);
    await this.usersService.markPhoneVerified(user.id);
    return user;
  }

  // password login
  async validateUserCredentials(phone: string, password: string) {
    const user = await this.usersService.findByPhone(phone);
    if (!user) throw new UnauthorizedException('Invalid credentials');
    const ok = await bcrypt.compare(password, user.passwordHash);
    if (!ok) throw new UnauthorizedException('Invalid credentials');
    if (!user.isPhoneVerified) throw new ForbiddenException('Phone not verified');
    return user;
  }

  // tokens
  async getTokens(userId: number) {
    const payload = { sub: userId };
    const accessToken = this.jwtService.sign(payload, {
      secret: process.env.JWT_ACCESS_SECRET,
      expiresIn: process.env.JWT_ACCESS_EXPIRES_IN || '15m',
    });
    const refreshToken = this.jwtService.sign(payload, {
      secret: process.env.JWT_REFRESH_SECRET,
      expiresIn: process.env.JWT_REFRESH_EXPIRES_IN || '7d',
    });
    return { accessToken, refreshToken };
  }

  async createSessionAndReturnTokens(userId: number) {
    const { accessToken, refreshToken } = await this.getTokens(userId);
    const refreshHash = await hashData(refreshToken);
    const expiresAt = add(new Date(), { days: 7 }); // same as refresh expiry
    await this.prisma.session.create({
      data: { userId, refreshHash, expiresAt },
    });
    return { accessToken, refreshToken };
  }

  async refreshTokens(userId: number, providedRefreshToken: string) {
    // find active session for user (we must compare provided refresh token to stored hashed one)
    const sessions = await this.prisma.session.findMany({ where: { userId }});
    for (const s of sessions) {
      const match = await compareHash(providedRefreshToken, s.refreshHash);
      if (match) {
        // check expiry
        if (isBefore(s.expiresAt, new Date())) {
          await this.prisma.session.delete({ where: { id: s.id }});
          throw new UnauthorizedException('Refresh token expired');
        }
        // OK: issue new pair, replace session (delete old, create new)
        await this.prisma.session.delete({ where: { id: s.id }});
        const tokens = await this.createSessionAndReturnTokens(userId);
        return tokens;
      }
    }
    throw new UnauthorizedException('Invalid refresh token');
  }

  async logout(userId: number, providedRefreshToken?: string) {
    if (providedRefreshToken) {
      // delete session matching the hash
      const sessions = await this.prisma.session.findMany({ where: { userId }});
      for (const s of sessions) {
        const match = await compareHash(providedRefreshToken, s.refreshHash);
        if (match) {
          await this.prisma.session.delete({ where: { id: s.id }});
          return true;
        }
      }
    }
    // otherwise delete all sessions for user
    await this.prisma.session.deleteMany({ where: { userId }});
    return true;
  }
}
