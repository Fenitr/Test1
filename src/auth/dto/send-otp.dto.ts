import { IsPhoneNumber, IsString, IsOptional } from 'class-validator';

export class SendOtpDto {
  @IsPhoneNumber(null)
  phone: string;

  @IsString()
  purpose: 'REGISTER' | 'LOGIN';
}
