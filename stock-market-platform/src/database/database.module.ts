import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { DatabaseSeeder } from './database.seeder';
import { CmsUser, CmsUserSchema } from '../cms/schemas/cms-user.schema';

@Module({
  imports: [MongooseModule.forFeature([{ name: CmsUser.name, schema: CmsUserSchema }])],
  providers: [DatabaseSeeder],
})
export class DatabaseModule {}
