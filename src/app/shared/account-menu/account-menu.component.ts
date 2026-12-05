import { ChangeDetectionStrategy, Component, inject, Injector, input } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { AuthService } from '../../core/auth/auth.service';
import { accountMenuLabel, AUTH_LABELS, COMMON_LABELS } from '../labels.constants';

/**
 * Toolbar account button: a menu with the signed-in email and "Esci". The app shell
 * loads it with @defer, so the menu and overlay code stay out of the initial bundle.
 */
@Component({
  selector: 'app-account-menu',
  imports: [MatButtonModule, MatIconModule, MatMenuModule],
  templateUrl: './account-menu.component.html',
  styleUrl: './account-menu.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AccountMenuComponent {
  private readonly auth = inject(AuthService);
  private readonly injector = inject(Injector);

  readonly email = input<string | null>(null);

  protected readonly labels = AUTH_LABELS;
  protected readonly accountMenuLabel = accountMenuLabel;

  /** On success SessionService opens the login page (see app.config.ts). */
  protected async logout(): Promise<void> {
    try {
      await this.auth.logout();
    } catch (e) {
      console.error(e);
      // Loaded on demand: only needed when signing out fails.
      const { MatSnackBar } = await import('@angular/material/snack-bar');
      this.injector
        .get(MatSnackBar)
        .open(AUTH_LABELS.logoutFailed, COMMON_LABELS.close, { duration: 5000 });
    }
  }
}
