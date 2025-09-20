import { Controller, Post, Body, HttpCode, HttpStatus, UseGuards, Req, Get } from '@nestjs/common';
import { AuthService } from './auth.service';
import { SendOtpDto } from './dto/send-otp.dto';
import { VerifyOtpDto } from './dto/verify-otp.dto';
import { LoginDto } from './dto/login.dto';
import { JwtAuthGuard } from './jwt-auth/jwt-auth.guard';
import { AuthGuard } from '@nestjs/passport';

@Controller('auth')
export class AuthController {
    constructor(private authService: AuthService) {}

    // --- GOOGLE ---
    @Get('google')
    @UseGuards(AuthGuard('google'))
    async googleLogin() {
        return { msg: 'Redirecting to Google...' };
    }

    @Get('google/callback')
    @UseGuards(AuthGuard('google'))
    async googleCallback(@Req() req) {
        return this.authService.socialLogin(req.user);
    }

    // --- FACEBOOK ---
    @Get('facebook')
    @UseGuards(AuthGuard('facebook'))
    async facebookLogin() {
        return { msg: 'Redirecting to Facebook...' };
    }

    @Get('facebook/callback')
    @UseGuards(AuthGuard('facebook'))
    async facebookCallback(@Req() req) {
        return this.authService.socialLogin(req.user);
    }

    // --- TWITTER ---
    @Get('twitter')
    @UseGuards(AuthGuard('twitter'))
    async twitterLogin() {
        return { msg: 'Redirecting to Twitter...' };
    }

    @Get('twitter/callback')
    @UseGuards(AuthGuard('twitter'))
    async twitterCallback(@Req() req) {
        return this.authService.socialLogin(req.user);
    }

    @Post('send-otp')
    async sendOtp(@Body() dto: SendOtpDto) {
        return this.authService.sendOtp(dto.phone, dto.purpose as any);
    }

    @Post('verify-otp')
    async verifyOtp(@Body() dto: VerifyOtpDto) {
        const res = await this.authService.verifyOtp(dto.phone, dto.code, dto.purpose as any);
        if (dto.purpose === 'REGISTER' && !res.user) {
            return { message: 'OTP valid. Create user account now.' };
        }
        if (dto.purpose === 'REGISTER' && res.user) {
            await this.authService.usersService.markPhoneVerified(res.user.id);
            const tokens = await this.authService.createSessionAndReturnTokens(res.user.id);
            return { message: 'Phone verified', tokens };
        }
        if (dto.purpose === 'LOGIN' && res.user) {
            const tokens = await this.authService.createSessionAndReturnTokens(res.user.id);
            return { message: 'Logged in with OTP', tokens };
        }
        return { message: 'OK' };
    }

    @Post('register')
    async register(@Body() body: { phone: string; password: string; role: string; otpCode?: string }) {
        const existing = await this.authService.usersService.findByPhone(body.phone);
        if (existing) throw new Error('Phone already registered');
        const user = await this.authService.createUserAfterOtp(body.phone, body.password, body.role);
        const tokens = await this.authService.createSessionAndReturnTokens(user.id);
        return { user, tokens };
    }

    @HttpCode(HttpStatus.OK)
    @Post('login')
    async login(@Body() dto: LoginDto) {
        const user = await this.authService.validateUserCredentials(dto.phone, dto.password);
        const tokens = await this.authService.createSessionAndReturnTokens(user.id);
        return { tokens, user: { id: user.id, phone: user.phone, role: user.role } };
    }

    @HttpCode(HttpStatus.OK)
    @Post('refresh')
    async refresh(@Body() body: { userId: number; refreshToken: string }) {
        const tokens = await this.authService.refreshTokens(body.userId, body.refreshToken);
        return tokens;
    }

    @UseGuards(JwtAuthGuard)
    @Post('logout')
    async logout(@Req() req, @Body() body: { refreshToken?: string }) {
        const userId = req.user.sub;
        await this.authService.logout(userId, body?.refreshToken);
        return { ok: true };
    }
}
