import { bootstrapApplication } from '@angular/platform-browser';
import { provideRouter, withHashLocation } from '@angular/router';
import { provideIonicAngular } from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import {
  gridOutline, phonePortraitOutline, layersOutline, speedometerOutline,
  calendarOutline, chevronForward, chevronDown, alertCircleOutline,
  checkmark, close, add, searchOutline, createOutline, timeOutline,
  flagOutline, arrowDown, arrowForward, linkOutline, settingsOutline,
  ellipsisHorizontal, copyOutline, downloadOutline, notificationsOutline,
} from 'ionicons/icons';

import { AppComponent } from './app/app.component';
import { routes } from './app/app.routes';

addIcons({
  'grid-outline': gridOutline,
  'phone-portrait-outline': phonePortraitOutline,
  'layers-outline': layersOutline,
  'speedometer-outline': speedometerOutline,
  'calendar-outline': calendarOutline,
  'chevron-forward': chevronForward,
  'chevron-down': chevronDown,
  'alert-circle-outline': alertCircleOutline,
  'checkmark': checkmark,
  'close': close,
  'add': add,
  'search-outline': searchOutline,
  'create-outline': createOutline,
  'time-outline': timeOutline,
  'flag-outline': flagOutline,
  'arrow-down': arrowDown,
  'arrow-forward': arrowForward,
  'link-outline': linkOutline,
  'settings-outline': settingsOutline,
  'ellipsis-horizontal': ellipsisHorizontal,
  'copy-outline': copyOutline,
  'download-outline': downloadOutline,
  'notifications-outline': notificationsOutline,
});

bootstrapApplication(AppComponent, {
  providers: [
    provideIonicAngular({ mode: 'md' }),
    provideRouter(routes, withHashLocation()),
  ],
}).catch((err) => console.error(err));
