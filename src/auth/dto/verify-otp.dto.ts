import { IsPhoneNumber, IsString } from 'class-validator';

export class VerifyOtpDto {
  @IsPhoneNumber(null)
  phone: string;

  @IsString()
  code: string;

  @IsString()
  purpose: 'REGISTER' | 'LOGIN';
}
