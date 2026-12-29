import { useTranslations } from 'next-intl';
import { placeOf, timeZones } from '@/rules/time-zone';

/** The options of a `Select` of time zones. The server writes them, because each browser has its own list. */
export function TimeZoneOptions({ chosen }: { chosen: string[] }) {
  const t = useTranslations('Settings.regions');
  return timeZones(...chosen).map(({ region, zones }) => (
    <optgroup key={region} label={isNamed(region) ? t(region) : t('other')}>
      {zones.map((zone) => (
        <option key={zone} value={zone}>
          {placeOf(zone)}
        </option>
      ))}
    </optgroup>
  ));
}

const named = ['Africa', 'America', 'Antarctica', 'Arctic', 'Asia', 'Atlantic', 'Australia', 'Europe', 'Indian', 'Pacific'] as const;
const isNamed = (region: string): region is (typeof named)[number] => named.some((name) => name === region);
