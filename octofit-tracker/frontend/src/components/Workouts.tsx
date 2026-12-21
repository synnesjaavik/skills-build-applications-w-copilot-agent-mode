import { useEffect, useState } from 'react';
import { getJson } from '../api/client.js';
import { CapabilityCard } from './CapabilityCard.js';

type WorkoutSuggestion = {
  title: string;
  reason: string;
};

export default function Workouts() {
  const [suggestions, setSuggestions] = useState<WorkoutSuggestion[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    getJson<{ suggestions: WorkoutSuggestion[] }>('/api/workouts/suggestions/mona@example.com')
      .then((data) => setSuggestions(data.suggestions))
      .catch((requestError: unknown) => {
        setError(requestError instanceof Error ? requestError.message : 'Unable to load workout suggestions');
      });
  }, []);

  return (
    <CapabilityCard
      title="Workout suggestions"
      description="Recommend workouts from activity patterns."
      loading={suggestions === null && error === null}
      error={error}
      empty={suggestions?.length === 0}
      emptyText="No workout suggestions found."
    >
      <ul>
        {suggestions?.map((suggestion, index) => (
          <li key={`${suggestion.title}-${index}`}>
            {suggestion.title} - {suggestion.reason}
          </li>
        ))}
      </ul>
    </CapabilityCard>
  );
}
