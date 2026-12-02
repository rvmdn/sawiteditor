import { TestBed } from '@angular/core/testing';

import { SawitService } from './sawit.service';

describe('SawitService', () => {
  let service: SawitService;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(SawitService);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});
