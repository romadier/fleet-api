export class PaginationMetaDto {
  /** @example 1 */
  page: number;

  /** @example 20 */
  limit: number;

  /** Total of items matching the filters. @example 30 */
  total: number;

  /** @example 2 */
  totalPages: number;
}
