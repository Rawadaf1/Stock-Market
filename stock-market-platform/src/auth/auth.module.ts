import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { JwtModule, JwtModuleOptions } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { JwtStrategy } from './jwt.strategy';
import { Member, MemberSchema } from '../members/schemas/member.schema';
import { CmsUser, CmsUserSchema } from '../cms/schemas/cms-user.schema';
import { NotificationsModule } from '../notifications/notifications.module';
import { EmailThrottleGuard } from '../common/guards/email-throttle.guard';
// KafkaModule is @Global() and injected automatically

@Module({
  imports: [
    PassportModule,
    JwtModule.registerAsync({
      imports: [ConfigModule],
      useFactory: (config: ConfigService): JwtModuleOptions => {
        const expiresIn = config.getOrThrow<string>('JWT_EXPIRES_IN') as NonNullable<
          JwtModuleOptions['signOptions']
        >['expiresIn'];

        return {
          secret: config.getOrThrow<string>('JWT_SECRET'),
          signOptions: { expiresIn },
        };
      },
      inject: [ConfigService],
    }),
    MongooseModule.forFeature([
      { name: Member.name, schema: MemberSchema },
      { name: CmsUser.name, schema: CmsUserSchema },
    ]),
    NotificationsModule,
    // KafkaProducerService available globally via KafkaModule in AppModule
  ],
  controllers: [AuthController],
  providers: [AuthService, JwtStrategy, EmailThrottleGuard],
  exports: [JwtModule],
})
export class AuthModule {}
