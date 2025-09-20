import { Module } from '@nestjs/common';
import { AuthService } from './auth.service';
import { AuthController } from './auth.controller';
import { PrismaModule } from '../../prisma/prisma.module';
import { UsersModule } from '../users/users.module';
import { JwtModule } from '@nestjs/jwt';
import { JwtStrategy } from './strategies/jwt.strategy';
import { GoogleStrategy } from './strategies/google.strategy';
import { FacebookStrategy } from './strategies/facebook.strategy';
import { TwitterStrategy } from './strategies/twitter.strategy';

@Module({
  imports: [
    PrismaModule,
    UsersModule,
    JwtModule.register({})
  ],
  providers: [AuthService, JwtStrategy, GoogleStrategy, FacebookStrategy, TwitterStrategy],
  controllers: [AuthController],
})
export class AuthModule {}
