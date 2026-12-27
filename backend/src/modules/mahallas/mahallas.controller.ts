import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Body,
  Param,
  Query,
  ParseIntPipe,
  UseGuards
} from '@nestjs/common';
import { MahallasService, CreateMahallaDto, UpdateMahallaDto } from './mahallas.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { AdminRole } from '../../database/entities/admin.entity';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { JwtPayload } from '../auth/types/jwt-payload.type';

@Controller('mahallas')
export class MahallasController {
  constructor(private readonly mahallasService: MahallasService) {}

  @Get()
  async getMahallas(@Query('districtId') districtId?: string) {
    const parsedDistrictId = districtId ? Number(districtId) : undefined;
    return this.mahallasService.findAll(parsedDistrictId);
  }

  @Get(':id')
  async getMahalla(@Param('id', ParseIntPipe) id: number) {
    return this.mahallasService.findOne(id);
  }

  @Post()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(AdminRole.SUPERADMIN, AdminRole.DISPATCHER)
  async createMahalla(@Body() dto: CreateMahallaDto, @CurrentUser() user: JwtPayload) {
    return this.mahallasService.create(dto, user);
  }

  @Put(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(AdminRole.SUPERADMIN, AdminRole.DISPATCHER)
  async updateMahalla(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateMahallaDto,
    @CurrentUser() user: JwtPayload
  ) {
    return this.mahallasService.update(id, dto, user);
  }

  @Delete(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(AdminRole.SUPERADMIN)
  async deleteMahalla(@Param('id', ParseIntPipe) id: number) {
    return this.mahallasService.delete(id);
  }
}
