import { Body, Controller, Delete, Get, HttpCode, Patch, Post, Put } from '@nestjs/common';
import { CurrentUser } from '@nestjs/authentication';
import type { UserProfile } from './user-profile.js';
import { type LinkWallet, linkWalletSchema, type UpdateProfile, updateProfileSchema } from './users.schemas.js';
import { UsersService } from './users.service.js';

@Controller('users/me')
export class UsersController {
  constructor(private readonly users: UsersService) {}

  @Get()
  me(@CurrentUser() user: UserProfile) {
    return user;
  }

  @Patch()
  update(@CurrentUser() user: UserProfile, @Body({ schema: updateProfileSchema }) body: UpdateProfile) {
    return this.users.updateProfile(user.id, body);
  }

  @Post('wallet/nonce')
  @HttpCode(200)
  walletChallenge(@CurrentUser() user: UserProfile) {
    return this.users.createWalletChallenge(user.id);
  }

  @Put('wallet')
  linkWallet(@CurrentUser() user: UserProfile, @Body({ schema: linkWalletSchema }) body: LinkWallet) {
    return this.users.linkWallet(user.id, body);
  }

  @Delete('wallet')
  @HttpCode(204)
  unlinkWallet(@CurrentUser() user: UserProfile) {
    return this.users.unlinkWallet(user.id);
  }
}
