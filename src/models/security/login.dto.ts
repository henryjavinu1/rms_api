import { IsNotEmpty, IsString } from 'class-validator';

export class LoginDto {
  @IsString()
  @IsNotEmpty()
  nickName!: string;

  @IsString()
  @IsNotEmpty()
  password!: string;
}
