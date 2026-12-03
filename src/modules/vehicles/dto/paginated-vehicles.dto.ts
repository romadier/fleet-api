import { PaginationMetaDto } from '../../../common/dto/pagination-meta.dto';
import { Vehicle } from '../entities/vehicle.entity';

/** Documents the paginated response of GET /vehicles for Swagger. */
export class PaginatedVehiclesDto {
  data: Vehicle[];
  meta: PaginationMetaDto;
}
