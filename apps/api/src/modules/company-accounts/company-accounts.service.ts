import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { AccountCategory, CompanyAccount, Prisma } from '@prisma/client';
import type {
  CreateAccountCategoryInput,
  CreateCompanyAccountInput,
  UpdateAccountCategoryInput,
  UpdateCompanyAccountInput,
} from '@orders/shared';
import { fromDate, toDate } from '../../common/dates';
import { PrismaService } from '../../prisma/prisma.service';

const toPublicCategory = (c: AccountCategory) => ({
  id: c.id,
  name: c.name,
  type: c.type,
  active: c.active,
});

type AccountWithRelations = CompanyAccount & {
  category: AccountCategory;
  createdBy: { id: string; name: string };
};

const toPublicAccount = (a: AccountWithRelations) => ({
  id: a.id,
  category: toPublicCategory(a.category),
  description: a.description,
  amountCents: a.amountCents,
  date: fromDate(a.date),
  dueDate: a.dueDate ? fromDate(a.dueDate) : null,
  settled: a.settled,
  createdBy: a.createdBy,
  createdAt: a.createdAt.toISOString(),
  updatedAt: a.updatedAt.toISOString(),
});

const handleCategoryConflict = (e: unknown) => {
  if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') {
    throw new ConflictException('Já existe uma categoria com esse nome e tipo');
  }
  throw e;
};

@Injectable()
export class CompanyAccountsService {
  constructor(private readonly prisma: PrismaService) {}

  // --- Categories ---

  async listCategories(includeInactive: boolean) {
    const categories = await this.prisma.accountCategory.findMany({
      where: includeInactive ? undefined : { active: true },
      orderBy: [{ type: 'asc' }, { name: 'asc' }],
    });
    return categories.map(toPublicCategory);
  }

  async createCategory(dto: CreateAccountCategoryInput) {
    try {
      const c = await this.prisma.accountCategory.create({ data: dto });
      return toPublicCategory(c);
    } catch (e) {
      return handleCategoryConflict(e);
    }
  }

  async updateCategory(id: string, dto: UpdateAccountCategoryInput) {
    const existing = await this.prisma.accountCategory.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Categoria não encontrada');
    try {
      const c = await this.prisma.accountCategory.update({ where: { id }, data: dto });
      return toPublicCategory(c);
    } catch (e) {
      return handleCategoryConflict(e);
    }
  }

  // --- Accounts ---

  async list(settled?: boolean) {
    const accounts = await this.prisma.companyAccount.findMany({
      where: settled === undefined ? undefined : { settled },
      orderBy: { date: 'desc' },
      include: { category: true, createdBy: { select: { id: true, name: true } } },
    });
    return accounts.map(toPublicAccount);
  }

  async find(id: string) {
    const a = await this.prisma.companyAccount.findUnique({
      where: { id },
      include: { category: true, createdBy: { select: { id: true, name: true } } },
    });
    if (!a) throw new NotFoundException('Conta não encontrada');
    return toPublicAccount(a);
  }

  /** Current balance: open (not settled) assets minus open liabilities. */
  async summary() {
    const open = await this.prisma.companyAccount.findMany({
      where: { settled: false },
      select: { amountCents: true, category: { select: { type: true } } },
    });
    let assetsCents = 0;
    let liabilitiesCents = 0;
    for (const a of open) {
      if (a.category.type === 'ASSET') assetsCents += a.amountCents;
      else liabilitiesCents += a.amountCents;
    }
    return { assetsCents, liabilitiesCents, netCents: assetsCents - liabilitiesCents };
  }

  async create(dto: CreateCompanyAccountInput, userId: string) {
    const a = await this.prisma.companyAccount.create({
      data: {
        categoryId: dto.categoryId,
        description: dto.description,
        amountCents: dto.amountCents,
        date: toDate(dto.date),
        dueDate: dto.dueDate ? toDate(dto.dueDate) : null,
        createdById: userId,
      },
      include: { category: true, createdBy: { select: { id: true, name: true } } },
    });
    return toPublicAccount(a);
  }

  async update(id: string, dto: UpdateCompanyAccountInput) {
    await this.find(id);
    const { date, dueDate, ...rest } = dto;
    const a = await this.prisma.companyAccount.update({
      where: { id },
      data: {
        ...rest,
        ...(date !== undefined && { date: toDate(date) }),
        ...(dueDate !== undefined && { dueDate: dueDate ? toDate(dueDate) : null }),
      },
      include: { category: true, createdBy: { select: { id: true, name: true } } },
    });
    return toPublicAccount(a);
  }
}
