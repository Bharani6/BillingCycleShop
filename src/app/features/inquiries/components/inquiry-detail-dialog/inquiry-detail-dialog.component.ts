import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule } from '@angular/material/dialog';
import { MatDividerModule } from '@angular/material/divider';
import { MatIconModule } from '@angular/material/icon';
import { Inquiry } from '../../models/inquiry.model';

@Component({
  selector: 'app-inquiry-detail-dialog',
  standalone: true,
  imports: [DatePipe, MatDialogModule, MatButtonModule, MatDividerModule, MatIconModule],
  templateUrl: './inquiry-detail-dialog.component.html',
  styleUrl: './inquiry-detail-dialog.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class InquiryDetailDialogComponent {
  readonly inquiry = inject<Inquiry>(MAT_DIALOG_DATA);
}
