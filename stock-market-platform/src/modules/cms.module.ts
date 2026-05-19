import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { CmsController } from '../controllers/cms.controller';
import { CmsService } from '../services/cms.service';
import { CmsUser, CmsUserSchema } from '../schemas/cms/cms-user.schema';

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
