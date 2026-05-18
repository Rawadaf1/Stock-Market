import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { CmsController } from './cms.controller';
import { CmsService } from './cms.service';
import { CmsUser, CmsUserSchema } from './schemas/cms-user.schema';

@Module({
  imports: [
    MongooseModule.forFeature([{ name: CmsUser.name, schema: CmsUserSchema }]),
    // KafkaProducerService available globally via KafkaModule
  ],
  controllers: [CmsController],
  providers: [CmsService],
  exports: [MongooseModule],
})
export class CmsModule {}
