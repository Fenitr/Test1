import { IsPhoneNumber, IsString } from 'class-validator';

export class LoginDto {
  @IsPhoneNumber(null)
  phone: string;

  @IsString()
  password: string;
}
