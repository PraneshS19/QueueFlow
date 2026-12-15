import { useQuery } from '@tanstack/react-query';
import { api } from '@/services/api';
export function useOrganisationTime() {
  const { data: settings } = useQuery({ queryKey: ['settings'], queryFn: api.settings });
  return (value: string, withDate = false) =>
    new Date(value).toLocaleTimeString('en-IN', {
      timeZone: settings?.timezone || 'Asia/Kolkata',
      hour: '2-digit',
      minute: '2-digit',
      ...(withDate ? { day: '2-digit' as const, month: 'short' as const } : {}),
    });
}
