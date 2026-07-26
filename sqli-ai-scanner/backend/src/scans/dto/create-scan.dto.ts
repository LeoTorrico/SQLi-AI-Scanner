import { Type } from 'class-transformer';
import {
  IsArray,
  IsEnum,
  IsIn,
  IsOptional,
  IsString,
  IsUrl,
  ValidateNested,
} from 'class-validator';

class ScanTargetDto {
  @IsUrl({ require_tld: false })
  url: string;

  @IsOptional()
  @IsIn(['GET', 'POST'])
  method?: 'GET' | 'POST';

  @IsOptional()
  @IsString()
  data?: string;
}

export class CreateScanDto {
  @IsOptional()
  @IsString()
  name?: string;

  @IsEnum(['sqlmap', 'ghauri', 'both', 'mock'] as any)
  engine: 'sqlmap' | 'ghauri' | 'both' | 'mock';

  @IsOptional()
  @IsString()
  authHeader?: string;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ScanTargetDto)
  targets: ScanTargetDto[];
}
