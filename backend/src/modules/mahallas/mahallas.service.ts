import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ConflictException,
  ForbiddenException,
  OnModuleInit,
  Logger
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { MahallaEntity } from '../../database/entities/mahalla.entity';
import { DistrictEntity } from '../../database/entities/district.entity';
import { AdminRole } from '../../database/entities/admin.entity';
import { JwtPayload } from '../auth/types/jwt-payload.type';
import { mahallaNameKey } from './mahalla-name';

export interface CreateMahallaDto {
  districtId: number;
  name: string;
  centerLat?: number;
  centerLng?: number;
}

export interface UpdateMahallaDto {
  name?: string;
  centerLat?: number;
  centerLng?: number;
}

/** SuperAdmin works with every district; everyone else only with their own. */
function assertOwnDistrict(districtId: number, user: JwtPayload): void {
  if (user.role !== AdminRole.SUPERADMIN && user.districtId !== districtId) {
    throw new ForbiddenException('Faqat o‘z tumaningizdagi mahallalarni qo‘shish va o‘zgartirish mumkin');
  }
}

function requireName(value: unknown): string {
  const name = typeof value === 'string' ? value.trim() : '';
  if (!name) throw new BadRequestException('Mahalla nomini kiriting');
  return name;
}

@Injectable()
export class MahallasService implements OnModuleInit {
  private readonly logger = new Logger(MahallasService.name);

  constructor(
    @InjectRepository(MahallaEntity)
    private readonly mahallaRepo: Repository<MahallaEntity>,
    @InjectRepository(DistrictEntity)
    private readonly districtRepo: Repository<DistrictEntity>
  ) {}

  async onModuleInit(): Promise<void> {
    // Demo seed disabled for clean testing from 0
  }

  async seedDefaultMahallas(): Promise<void> {
    const districts = await this.districtRepo.find();
    for (const d of districts) {
      const mahallaCount = await this.mahallaRepo.count({ where: { districtId: d.id } });
      if (mahallaCount === 0) {
        let sampleMahallas: Array<{ name: string; centerLat: number; centerLng: number }> = [];
        if (d.code === 'davlatobod') {
          sampleMahallas = [
            { name: 'Yuksalish MFY', centerLat: 41.0112, centerLng: 71.5721 },
            { name: 'Navbahor MFY', centerLat: 41.0150, centerLng: 71.5800 },
            { name: 'Orzu MFY', centerLat: 41.0080, centerLng: 71.5650 },
            { name: 'Damariq MFY', centerLat: 41.0200, centerLng: 71.5700 },
            { name: 'To‘qimachi MFY', centerLat: 41.0050, centerLng: 71.5850 }
          ];
        } else if (d.code === 'yangi_namangan') {
          sampleMahallas = [
            { name: 'Mustaqillik MFY', centerLat: 41.0250, centerLng: 71.6500 },
            { name: 'Oromgoh MFY', centerLat: 41.0300, centerLng: 71.6550 },
            { name: 'Mingchinor MFY', centerLat: 41.0200, centerLng: 71.6450 }
          ];
        } else if (d.code === 'chust') {
          sampleMahallas = [
            { name: 'Bibiona MFY', centerLat: 41.0089, centerLng: 71.2289 },
            { name: 'Chustiy MFY', centerLat: 41.0120, centerLng: 71.2320 },
            { name: 'Varzik MFY', centerLat: 41.0150, centerLng: 71.2200 }
          ];
        }

        for (const m of sampleMahallas) {
          const entity = this.mahallaRepo.create({
            districtId: d.id,
            name: m.name,
            centerLat: m.centerLat,
            centerLng: m.centerLng
          });
          await this.mahallaRepo.save(entity);
        }
        if (sampleMahallas.length > 0) {
          this.logger.log(`Initial mahallas seeded for ${d.name}`);
        }
      }
    }
  }

  async findAll(districtId?: number): Promise<MahallaEntity[]> {
    if (districtId) {
      return this.mahallaRepo.find({
        where: { districtId },
        order: { name: 'ASC' }
      });
    }

    return this.mahallaRepo.find({
      order: { name: 'ASC' }
    });
  }

  async findOne(id: number): Promise<MahallaEntity> {
    const mahalla = await this.mahallaRepo.findOne({
      where: { id },
      relations: ['district']
    });

    if (!mahalla) {
      throw new NotFoundException(`Mahalla #${id} topilmadi`);
    }

    return mahalla;
  }

  private async assertNameIsFree(districtId: number, name: string, exceptId?: number): Promise<void> {
    const key = mahallaNameKey(name);
    const neighbours = await this.mahallaRepo.find({ where: { districtId } });
    if (neighbours.some((other) => other.id !== exceptId && mahallaNameKey(other.name) === key)) {
      throw new ConflictException('Bu tumanda bunday nomli mahalla allaqachon mavjud');
    }
  }

  async create(dto: CreateMahallaDto, user: JwtPayload): Promise<MahallaEntity> {
    const districtId = Number(dto.districtId);
    if (!Number.isInteger(districtId) || districtId < 1) throw new BadRequestException('Tumanni tanlang');
    assertOwnDistrict(districtId, user);
    const name = requireName(dto.name);
    await this.assertNameIsFree(districtId, name);

    const entity = this.mahallaRepo.create({
      districtId,
      name,
      centerLat: dto.centerLat || null,
      centerLng: dto.centerLng || null
    });

    return this.mahallaRepo.save(entity);
  }

  async update(id: number, dto: UpdateMahallaDto, user: JwtPayload): Promise<MahallaEntity> {
    const mahalla = await this.findOne(id);
    assertOwnDistrict(mahalla.districtId, user);

    // The body is not validated, so only these three fields are taken from it.
    if (dto.name !== undefined) {
      const name = requireName(dto.name);
      // Rows that already share a name stay editable; only taking another mahalla's name is refused.
      if (mahallaNameKey(name) !== mahallaNameKey(mahalla.name)) {
        await this.assertNameIsFree(mahalla.districtId, name, mahalla.id);
      }
      mahalla.name = name;
    }
    if (dto.centerLat !== undefined) mahalla.centerLat = dto.centerLat;
    if (dto.centerLng !== undefined) mahalla.centerLng = dto.centerLng;
    return this.mahallaRepo.save(mahalla);
  }

  async delete(id: number): Promise<{ success: boolean }> {
    const mahalla = await this.findOne(id);
    await this.mahallaRepo.remove(mahalla);
    return { success: true };
  }
}
