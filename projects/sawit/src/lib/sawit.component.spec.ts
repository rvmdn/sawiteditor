import { ComponentFixture, TestBed } from '@angular/core/testing';

import { SawitComponent } from './sawit.component';

describe('SawitComponent', () => {
  let component: SawitComponent;
  let fixture: ComponentFixture<SawitComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SawitComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(SawitComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
