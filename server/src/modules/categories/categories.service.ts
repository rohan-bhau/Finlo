import type { Category, IncomeSource } from '@prisma/client';
import {
  ERROR_CODES,
  type CategoryDto,
  type CreateCategoryInput,
  type CreateIncomeSourceInput,
  type IncomeSourceDto,
  type UpdateCategoryInput,
} from '@finlo/shared';
import { prisma } from '../../config/prisma.js';
import { AppError } from '../../lib/errors.js';

function toCategoryDto(category: Category): CategoryDto {
  return {
    id: category.id,
    name: category.name,
    icon: category.icon,
    presetDescriptions: category.presetDescriptions,
    isSystem: category.isSystem,
    isArchived: category.isArchived,
  };
}

function toIncomeSourceDto(source: IncomeSource): IncomeSourceDto {
  return {
    id: source.id,
    name: source.name,
    isArchived: source.isArchived,
  };
}

export async function listCategories(
  userId: string,
  includeArchived = false
): Promise<CategoryDto[]> {
  const categories = await prisma.category.findMany({
    where: {
      userId,
      type: 'EXPENSE',
      ...(includeArchived ? {} : { isArchived: false }),
    },
    orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
  });
  return categories.map(toCategoryDto);
}

export async function createCategory(
  userId: string,
  input: CreateCategoryInput
): Promise<CategoryDto> {
  const duplicate = await prisma.category.findFirst({
    where: { userId, type: 'EXPENSE', name: input.name },
  });
  if (duplicate) {
    throw new AppError(409, ERROR_CODES.CONFLICT, 'A category with this name already exists');
  }

  const maxOrder = await prisma.category.aggregate({
    where: { userId, type: 'EXPENSE' },
    _max: { sortOrder: true },
  });

  const category = await prisma.category.create({
    data: {
      userId,
      name: input.name,
      type: 'EXPENSE',
      icon: input.icon,
      presetDescriptions: input.presetDescriptions,
      isSystem: false,
      sortOrder: (maxOrder._max.sortOrder ?? -1) + 1,
    },
  });

  return toCategoryDto(category);
}

export async function updateCategory(
  userId: string,
  categoryId: string,
  input: UpdateCategoryInput
): Promise<CategoryDto> {
  const existing = await prisma.category.findFirst({
    where: { id: categoryId, userId },
  });
  if (!existing) {
    throw new AppError(404, ERROR_CODES.NOT_FOUND, 'Category not found');
  }
  if (existing.isSystem && input.isArchived === true) {
    throw new AppError(400, ERROR_CODES.VALIDATION_ERROR, 'System category cannot be archived');
  }

  const updated = await prisma.category.update({
    where: { id: existing.id },
    data: {
      ...(input.name !== undefined && !existing.isSystem ? { name: input.name } : {}),
      ...(input.icon !== undefined ? { icon: input.icon } : {}),
      ...(input.presetDescriptions !== undefined
        ? { presetDescriptions: input.presetDescriptions }
        : {}),
      ...(input.isArchived !== undefined ? { isArchived: input.isArchived } : {}),
    },
  });

  return toCategoryDto(updated);
}

export async function listIncomeSources(userId: string): Promise<IncomeSourceDto[]> {
  const sources = await prisma.incomeSource.findMany({
    where: { userId, isArchived: false },
    orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
  });
  return sources.map(toIncomeSourceDto);
}

export async function createIncomeSource(
  userId: string,
  input: CreateIncomeSourceInput
): Promise<IncomeSourceDto> {
  const duplicate = await prisma.incomeSource.findFirst({
    where: { userId, name: input.name },
  });
  if (duplicate) {
    throw new AppError(409, ERROR_CODES.CONFLICT, 'This income source already exists');
  }

  const maxOrder = await prisma.incomeSource.aggregate({
    where: { userId },
    _max: { sortOrder: true },
  });

  const created = await prisma.incomeSource.create({
    data: {
      userId,
      name: input.name,
      sortOrder: (maxOrder._max.sortOrder ?? -1) + 1,
    },
  });

  return toIncomeSourceDto(created);
}
