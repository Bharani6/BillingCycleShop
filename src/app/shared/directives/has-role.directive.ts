import { Directive, effect, inject, input, TemplateRef, ViewContainerRef } from '@angular/core';
import { UserRole } from '../../core/models/auth.model';
import { AuthService } from '../../core/services/auth.service';

@Directive({
  selector: '[appHasRole]',
  standalone: true,
})
export class HasRoleDirective {
  private readonly templateRef = inject(TemplateRef<unknown>);
  private readonly viewContainer = inject(ViewContainerRef);
  private readonly authService = inject(AuthService);

  readonly appHasRole = input.required<readonly UserRole[]>();

  private isRendered = false;

  constructor() {
    effect(() => {
      const allowed = this.appHasRole();
      const currentRole = this.authService.userRole();
      const shouldShow = currentRole !== null && allowed.includes(currentRole);

      if (shouldShow && !this.isRendered) {
        this.viewContainer.createEmbeddedView(this.templateRef);
        this.isRendered = true;
      } else if (!shouldShow && this.isRendered) {
        this.viewContainer.clear();
        this.isRendered = false;
      }
    });
  }
}
