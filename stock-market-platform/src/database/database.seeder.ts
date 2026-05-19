import { Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import * as bcrypt from 'bcryptjs';
import { CmsUser, CmsUserDocument } from '../schemas/cms/cms-user.schema';
import { CmsRole } from '../types/index';

@Injectable()
export class DatabaseSeeder implements OnApplicationBootstrap {
  private readonly logger = new Logger(DatabaseSeeder.name);

  constructor(
    @InjectModel(CmsUser.name) private cmsUserModel: Model<CmsUserDocument>,
    private config: ConfigService,
  ) {}

  async onApplicationBootstrap(): Promise<void> {
    await this.seedSuperAdmin();
  }

  private async seedSuperAdmin(): Promise<void> {
    const existing = await this.cmsUserModel.findOne({ role: CmsRole.ADMINISTRATOR });
    if (existing) return;

    const password = this.config.getOrThrow<string>('ADMIN_DEFAULT_PASSWORD');
    const hashed = await bcrypt.hash(password, 10);

    await this.cmsUserModel.create({
      fullName: 'Omar - Super Admin',
      email: this.config.getOrThrow<string>('ADMIN_EMAIL'),
      password: hashed,
      role: CmsRole.ADMINISTRATOR,
      isActive: true,
    });

    this.logger.log('Super admin seeded successfully');
  }
}
