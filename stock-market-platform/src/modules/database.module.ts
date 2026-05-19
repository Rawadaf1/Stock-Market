import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { DatabaseSeeder } from '../database/database.seeder';
import { CmsUser, CmsUserSchema } from '../schemas/cms/cms-user.schema';

@Module({
  imports: [MongooseModule.forFeature([{ name: CmsUser.name, schema: CmsUserSchema }])],
  providers: [DatabaseSeeder],
})
export class DatabaseModule {}
