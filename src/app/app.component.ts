import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { MatToolbarModule } from '@angular/material/toolbar';
import { RouterLink, RouterOutlet } from '@angular/router';
import { AuthService } from './core/auth/auth.service';
import { nextThemeMode, type ThemeMode } from './core/theme/theme.constants';
import { ThemeService } from './core/theme/theme.service';
import { AccountMenuComponent } from './shared/account-menu/account-menu.component';
import { APP_LABELS, AUTH_LABELS, themeToggleLabel } from './shared/labels.constants';

/** Icon of the theme toggle for each mode (Material Symbols). */
const THEME_ICONS: Readonly<Record<ThemeMode, string>> = {
  auto: 'brightness_auto',
  light: 'light_mode',
  dark: 'dark_mode',
};

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, RouterLink, MatToolbarModule, MatIconModule, AccountMenuComponent],
  templateUrl: './app.component.html',
  styleUrl: './app.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AppComponent {
  protected readonly auth = inject(AuthService);
  protected readonly labels = APP_LABELS;
  protected readonly authLabels = AUTH_LABELS;
  protected readonly theme = inject(ThemeService);

  protected readonly themeIcon = computed(() => THEME_ICONS[this.theme.mode()]);
  /** "Tema: automatico. Passa al tema chiaro": the current mode and what a click does. */
  protected readonly themeLabel = computed(() => {
    const mode = this.theme.mode();
    return themeToggleLabel(mode, nextThemeMode(mode));
  });
}
