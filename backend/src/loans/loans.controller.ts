import { Controller, Get, Param, Query } from '@nestjs/common';
import { Public } from '@nestjs/authentication';
import { idSchema } from '../common/schemas.js';
import { type LoansQuery, loansQuerySchema } from './loans.schemas.js';
import { LoansService } from './loans.service.js';

@Public()
@Controller('loans')
export class LoansController {
  constructor(private readonly loans: LoansService) {}

  @Get()
  list(@Query({ schema: loansQuerySchema }) query: LoansQuery) {
    return this.loans.list(query);
  }

  @Get(':id')
  findOne(@Param('id', { schema: idSchema }) id: number) {
    return this.loans.findOne(id);
  }
}
