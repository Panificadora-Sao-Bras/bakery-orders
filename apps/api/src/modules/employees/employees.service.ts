import { Injectable, NotFoundException } from '@nestjs/common';
import { Employee } from '@prisma/client';
import type { ChangeSalaryInput, CreateEmployeeInput, UpdateEmployeeInput } from '@orders/shared';
import { fromDate, toDate } from '../../common/dates';
import { PrismaService } from '../../prisma/prisma.service';

const toPublic = (e: Employee, currentSalaryCents: number) => ({
  id: e.id,
  name: e.name,
  position: e.position,
  phone: e.phone,
  document: e.document,
  hiredAt: fromDate(e.hiredAt),
  terminatedAt: e.terminatedAt ? fromDate(e.terminatedAt) : null,
  active: e.active,
  userId: e.userId,
  currentSalaryCents,
  createdAt: e.createdAt.toISOString(),
  updatedAt: e.updatedAt.toISOString(),
});

@Injectable()
export class EmployeesService {
  constructor(private readonly prisma: PrismaService) {}

  private async currentSalary(employeeId: string) {
    const last = await this.prisma.employeeSalaryHistory.findFirst({
      where: { employeeId },
      orderBy: { effectiveFrom: 'desc' },
    });
    return last?.salaryCents ?? 0;
  }

  async list(includeInactive: boolean) {
    const employees = await this.prisma.employee.findMany({
      where: includeInactive ? undefined : { active: true },
      orderBy: { name: 'asc' },
    });
    return Promise.all(employees.map(async (e) => toPublic(e, await this.currentSalary(e.id))));
  }

  async find(id: string) {
    const e = await this.prisma.employee.findUnique({ where: { id } });
    if (!e) throw new NotFoundException('Funcionário não encontrado');
    return toPublic(e, await this.currentSalary(id));
  }

  async salaryHistory(id: string) {
    await this.find(id);
    const history = await this.prisma.employeeSalaryHistory.findMany({
      where: { employeeId: id },
      orderBy: { effectiveFrom: 'desc' },
      include: { changedBy: { select: { id: true, name: true } } },
    });
    return history.map((h) => ({
      id: h.id,
      employeeId: h.employeeId,
      salaryCents: h.salaryCents,
      effectiveFrom: h.effectiveFrom.toISOString(),
      changedBy: h.changedBy,
    }));
  }

  async create(dto: CreateEmployeeInput, userId: string) {
    const employee = await this.prisma.$transaction(async (tx) => {
      const created = await tx.employee.create({
        data: {
          name: dto.name,
          position: dto.position,
          phone: dto.phone ?? null,
          document: dto.document ?? null,
          hiredAt: toDate(dto.hiredAt),
          userId: dto.userId ?? null,
        },
      });
      await tx.employeeSalaryHistory.create({
        data: { employeeId: created.id, salaryCents: dto.salaryCents, changedById: userId },
      });
      return created;
    });
    return toPublic(employee, dto.salaryCents);
  }

  async update(id: string, dto: UpdateEmployeeInput) {
    await this.find(id);
    const { terminatedAt, ...rest } = dto;
    const e = await this.prisma.employee.update({
      where: { id },
      data: {
        ...rest,
        ...(terminatedAt !== undefined && {
          terminatedAt: terminatedAt ? toDate(terminatedAt) : null,
        }),
      },
    });
    return toPublic(e, await this.currentSalary(id));
  }

  async changeSalary(id: string, dto: ChangeSalaryInput, userId: string) {
    await this.find(id);
    await this.prisma.employeeSalaryHistory.create({
      data: { employeeId: id, salaryCents: dto.salaryCents, changedById: userId },
    });
    const e = await this.prisma.employee.findUniqueOrThrow({ where: { id } });
    return toPublic(e, dto.salaryCents);
  }
}
