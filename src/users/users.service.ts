import { Injectable, BadRequestException, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import * as bcrypt from 'bcryptjs';
import { Prisma, Role } from '@prisma/client';

@Injectable()
export class UsersService {
  constructor(private prisma: PrismaService) {}

  async createUser(phone: string, password: string, role: Role) {
    const existing = await this.prisma.user.findUnique({ where: { phone }});
    if (existing) throw new BadRequestException('Phone already used');
    const passwordHash = await bcrypt.hash(password, 10);
    return this.prisma.user.create({
      data: { phone, passwordHash, role },
      select: { id: true, phone: true, role: true, isPhoneVerified: true, createdAt: true }
    });
  }

  async findByPhone(phone: string) {
    return this.prisma.user.findUnique({ where: { phone }});
  }

  async findById(id: number) {
    return this.prisma.user.findUnique({ where: { id }});
  }

  async markPhoneVerified(userId: number) {
    return this.prisma.user.update({
      where: { id: userId },
      data: { isPhoneVerified: true },
    });
  }
}
