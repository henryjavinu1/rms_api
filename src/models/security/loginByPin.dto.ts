import { IsNotEmpty, IsString, IsUUID, Length } from 'class-validator';

export class LoginByPinDto {
  @IsUUID()
  idBranch!: string;

  @IsString()
  @IsNotEmpty()
  @Length(4, 6)
  pinCode!: string;
}
