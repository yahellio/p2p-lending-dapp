import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post, Query } from '@nestjs/common';
import { CurrentUser, Public } from '@nestjs/authentication';
import { idSchema } from '../common/schemas.js';
import type { UserProfile } from '../users/user-profile.js';
import {
  type CreateRequest,
  createRequestSchema,
  type RequestsQuery,
  requestsQuerySchema,
  type UpdateRequest,
  updateRequestSchema,
} from './requests.schemas.js';
import { RequestsService } from './requests.service.js';

@Controller('requests')
export class RequestsController {
  constructor(private readonly requests: RequestsService) {}

  @Public()
  @Get()
  list(@Query({ schema: requestsQuerySchema }) query: RequestsQuery) {
    return this.requests.list(query);
  }

  @Public()
  @Get(':id')
  findOne(@Param('id', { schema: idSchema }) id: number) {
    return this.requests.findOne(id);
  }

  @Post()
  create(@CurrentUser() user: UserProfile, @Body({ schema: createRequestSchema }) body: CreateRequest) {
    return this.requests.create(user, body);
  }

  @Patch(':id')
  update(
    @CurrentUser() user: UserProfile,
    @Param('id', { schema: idSchema }) id: number,
    @Body({ schema: updateRequestSchema }) body: UpdateRequest,
  ) {
    return this.requests.update(user.id, id, body);
  }

  @Delete(':id')
  @HttpCode(204)
  remove(@CurrentUser() user: UserProfile, @Param('id', { schema: idSchema }) id: number) {
    return this.requests.remove(user.id, id);
  }
}
