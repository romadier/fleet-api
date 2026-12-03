import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiConflictResponse,
  ApiNotFoundResponse,
  ApiTags,
  ApiUnauthorizedResponse,
  ApiUnprocessableEntityResponse,
} from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import type { AuthenticatedUser } from '../../common/interfaces/authenticated-user.interface';
import { CreateModelDto } from './dto/create-model.dto';
import { FindModelsQueryDto } from './dto/find-models-query.dto';
import { UpdateModelDto } from './dto/update-model.dto';
import { Model } from './entities/model.entity';
import { ModelsService } from './models.service';

@ApiTags('models')
@ApiBearerAuth()
@ApiUnauthorizedResponse({ description: 'Missing, invalid or expired token' })
@Controller('models')
export class ModelsController {
  constructor(private readonly modelsService: ModelsService) {}

  @Post()
  @ApiBadRequestResponse({ description: 'Invalid body' })
  @ApiConflictResponse({ description: 'Model already exists' })
  @ApiUnprocessableEntityResponse({ description: 'Brand does not exist' })
  create(
    @Body() dto: CreateModelDto,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<Model> {
    return this.modelsService.create(dto, user.id);
  }

  @Get()
  findAll(@Query() query: FindModelsQueryDto): Promise<Model[]> {
    return this.modelsService.findAll(query);
  }

  @Get(':id')
  @ApiNotFoundResponse({ description: 'Model not found' })
  findOne(@Param('id', ParseIntPipe) id: number): Promise<Model> {
    return this.modelsService.findOne(id);
  }

  @Patch(':id')
  @ApiBadRequestResponse({ description: 'Invalid body' })
  @ApiNotFoundResponse({ description: 'Model not found' })
  @ApiConflictResponse({ description: 'Model already exists' })
  @ApiUnprocessableEntityResponse({ description: 'Brand does not exist' })
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateModelDto,
  ): Promise<Model> {
    return this.modelsService.update(id, dto);
  }

  @Delete(':id')
  @ApiNotFoundResponse({ description: 'Model not found' })
  @ApiConflictResponse({ description: 'Model has vehicles' })
  @HttpCode(HttpStatus.NO_CONTENT)
  remove(@Param('id', ParseIntPipe) id: number): Promise<void> {
    return this.modelsService.remove(id);
  }
}
