import { Injectable, ConflictException, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import * as bcrypt from 'bcryptjs';
import { CmsUser, CmsUserDocument } from '../schemas/cms/cms-user.schema';
import { KafkaProducerService } from '../kafka/kafka-producer.service';
import { CreateCmsUserDto } from '../dto/cms/cms.dto';
import { CmsUsersQueryDto } from '../dto/cms/cms-query.dto';
import { normalizePagination } from '../utils/index';

function generateTempPassword(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789@#!';
  let pwd = '';
  for (let i = 0; i < 12; i++) {
    pwd += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return pwd;
}

@Injectable()
export class CmsService {
  constructor(
    @InjectModel(CmsUser.name) private cmsUserModel: Model<CmsUserDocument>,
    private notifications: KafkaProducerService,
  ) {}

  async createUser(dto: CreateCmsUserDto): Promise<{ message: string }> {
    const existing = await this.cmsUserModel.findOne({ email: dto.email.toLowerCase() });
    if (existing) throw new ConflictException('Email already in use');

    const tempPassword = generateTempPassword();
    const hashed = await bcrypt.hash(tempPassword, 10);

    await this.cmsUserModel.create({
      email: dto.email.toLowerCase(),
      fullName: dto.fullName,
      role: dto.role,
      password: hashed,
    });

    await this.notifications.sendCmsAccountProvisioned({
      email: dto.email,
      tempPassword,
      role: dto.role,
    });

    return { message: `CMS user created. Credentials sent to ${dto.email}` };
  }

  async findAll(query: CmsUsersQueryDto) {
    const { page, limit, skip } = normalizePagination(query);
    const [data, total] = await Promise.all([
      this.cmsUserModel
        .find()
        .select('-password')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      this.cmsUserModel.countDocuments(),
    ]);

    return { data, total, page, limit };
  }

  async findOne(id: string) {
    const user = await this.cmsUserModel.findById(id).select('-password');
    if (!user) throw new NotFoundException('CMS user not found');
    return user;
  }

  async deactivate(id: string) {
    const user = await this.cmsUserModel.findById(id);
    if (!user) throw new NotFoundException('CMS user not found');

    return this.cmsUserModel.findByIdAndUpdate(
      id,
      { isActive: false },
      { returnDocument: 'after' },
    );
  }
}
