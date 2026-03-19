"use client";

import { useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import { getUniqueDestinations } from "@/data/hotels";
import { validateSearchForm, getTodayDateString, type SearchFormErrors } from "@/lib/validation";

const destinations = getUniqueDestinations();

export function SearchForm() {
  const router = useRouter();
  const [destination, setDestination] = useState("");
  const [checkIn, setCheckIn] = useState("");
  const [checkOut, setCheckOut] = useState("");
  const [adults, setAdults] = useState(1);
  const [children, setChildren] = useState(0);
  const [rooms, setRooms] = useState(1);
  const [errors, setErrors] = useState<SearchFormErrors>({});
  const [isSearching, setIsSearching] = useState(false);

  const MIN_ADULTS = 1;
  const MAX_ADULTS = 20;
  const MIN_CHILDREN = 0;
  const MAX_CHILDREN = 20;
  const MIN_ROOMS = 1;
  const MAX_ROOMS = 10;

  const clampInt = (value: number, min: number, max: number): number => {
    if (!Number.isFinite(value)) return min;
    return Math.min(max, Math.max(min, Math.trunc(value)));
  };

  const handleSubmit = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      if (isSearching) return;
      const formErrors = validateSearchForm(
        destination,
        checkIn,
        checkOut,
        adults,
        children,
        rooms
      );
      if (Object.keys(formErrors).length > 0) {
        setErrors(formErrors);
        return;
      }
      setErrors({});
      setIsSearching(true);

      // Ensure the "Searching…" state paints before Next navigates away.
      await new Promise<void>((resolve) => {
        window.requestAnimationFrame(() => resolve());
      });

      const params = new URLSearchParams({
        destination: destination.trim(),
        checkIn,
        checkOut,
        adults: String(adults),
        children: String(children),
        rooms: String(rooms),
      });

      router.push(`/results?${params.toString()}`);
    },
    [destination, checkIn, checkOut, adults, children, rooms, isSearching, router]
  );

  return (
    <form
      onSubmit={handleSubmit}
      className="mx-auto max-w-xl rounded-lg border border-gray-200 bg-white p-6 shadow-sm"
      noValidate
      aria-busy={isSearching}
    >
      <h2 className="mb-4 text-lg font-semibold text-gray-900">
        Find your stay
      </h2>
      <div className="space-y-4">
        <div>
          <label htmlFor="destination" className="mb-1 block text-sm font-medium text-gray-700">
            Destination
          </label>
          <select
            id="destination"
            value={destination}
            onChange={(e) => setDestination(e.target.value)}
            className="w-full rounded-md border border-gray-300 px-3 py-2 text-gray-900 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
            aria-invalid={Boolean(errors.destination)}
            aria-describedby={errors.destination ? "destination-error" : undefined}
          >
            <option value="">Select a city</option>
            {destinations.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
          {errors.destination && (
            <p id="destination-error" className="mt-1 text-sm text-red-600" role="alert">
              {errors.destination}
            </p>
          )}
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="checkIn" className="mb-1 block text-sm font-medium text-gray-700">
              Check-in
            </label>
            <input
              id="checkIn"
              type="date"
              value={checkIn}
              min={getTodayDateString()}
              onChange={(e) => setCheckIn(e.target.value)}
              className="w-full rounded-md border border-gray-300 px-3 py-2 text-gray-900 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
              aria-invalid={Boolean(errors.checkIn)}
              aria-describedby={errors.checkIn ? "checkIn-error" : undefined}
            />
            {errors.checkIn && (
              <p id="checkIn-error" className="mt-1 text-sm text-red-600" role="alert">
                {errors.checkIn}
              </p>
            )}
          </div>
          <div>
            <label htmlFor="checkOut" className="mb-1 block text-sm font-medium text-gray-700">
              Check-out
            </label>
            <input
              id="checkOut"
              type="date"
              value={checkOut}
              min={checkIn || getTodayDateString()}
              onChange={(e) => setCheckOut(e.target.value)}
              className="w-full rounded-md border border-gray-300 px-3 py-2 text-gray-900 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
              aria-invalid={Boolean(errors.checkOut)}
              aria-describedby={errors.checkOut ? "checkOut-error" : undefined}
            />
            {errors.checkOut && (
              <p id="checkOut-error" className="mt-1 text-sm text-red-600" role="alert">
                {errors.checkOut}
              </p>
            )}
          </div>
        </div>
        <div>
          <div className="mb-1 block text-sm font-medium text-gray-700">
            Party details
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label htmlFor="adults" className="mb-1 block text-sm font-medium text-gray-700">
                Adults
              </label>
              <div className="flex items-stretch gap-2">
                <button
                  type="button"
                  onClick={() => setAdults((a) => clampInt(a - 1, MIN_ADULTS, MAX_ADULTS))}
                  disabled={isSearching || adults <= MIN_ADULTS}
                  aria-label="Decrease adults"
                  className="flex w-11 items-center justify-center rounded-md border border-gray-300 bg-white px-2 py-2 text-gray-700 hover:bg-gray-50 disabled:opacity-50"
                >
                  −
                </button>
                <input
                  id="adults"
                  inputMode="numeric"
                  type="number"
                  min={MIN_ADULTS}
                  max={MAX_ADULTS}
                  step={1}
                  value={adults}
                  onChange={(e) => {
                    const nextRaw = Number.parseInt(e.target.value, 10);
                    setAdults(Number.isNaN(nextRaw) ? MIN_ADULTS : clampInt(nextRaw, MIN_ADULTS, MAX_ADULTS));
                  }}
                  className="w-full rounded-md border border-gray-300 px-3 py-2 text-center text-gray-900 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                  aria-invalid={Boolean(errors.adults)}
                  aria-describedby={errors.adults ? "adults-error" : undefined}
                />
                <button
                  type="button"
                  onClick={() => setAdults((a) => clampInt(a + 1, MIN_ADULTS, MAX_ADULTS))}
                  disabled={isSearching || adults >= MAX_ADULTS}
                  aria-label="Increase adults"
                  className="flex w-11 items-center justify-center rounded-md border border-gray-300 bg-white px-2 py-2 text-gray-700 hover:bg-gray-50 disabled:opacity-50"
                >
                  +
                </button>
              </div>
              {errors.adults && (
                <p id="adults-error" className="mt-1 text-sm text-red-600" role="alert">
                  {errors.adults}
                </p>
              )}
            </div>

            <div>
              <label htmlFor="children" className="mb-1 block text-sm font-medium text-gray-700">
                Children
              </label>
              <div className="flex items-stretch gap-2">
                <button
                  type="button"
                  onClick={() => setChildren((c) => clampInt(c - 1, MIN_CHILDREN, MAX_CHILDREN))}
                  disabled={isSearching || children <= MIN_CHILDREN}
                  aria-label="Decrease children"
                  className="flex w-11 items-center justify-center rounded-md border border-gray-300 bg-white px-2 py-2 text-gray-700 hover:bg-gray-50 disabled:opacity-50"
                >
                  −
                </button>
                <input
                  id="children"
                  inputMode="numeric"
                  type="number"
                  min={MIN_CHILDREN}
                  max={MAX_CHILDREN}
                  step={1}
                  value={children}
                  onChange={(e) => {
                    const nextRaw = Number.parseInt(e.target.value, 10);
                    setChildren(Number.isNaN(nextRaw) ? MIN_CHILDREN : clampInt(nextRaw, MIN_CHILDREN, MAX_CHILDREN));
                  }}
                  className="w-full rounded-md border border-gray-300 px-3 py-2 text-center text-gray-900 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                  aria-invalid={Boolean(errors.children)}
                  aria-describedby={errors.children ? "children-error" : undefined}
                />
                <button
                  type="button"
                  onClick={() => setChildren((c) => clampInt(c + 1, MIN_CHILDREN, MAX_CHILDREN))}
                  disabled={isSearching || children >= MAX_CHILDREN}
                  aria-label="Increase children"
                  className="flex w-11 items-center justify-center rounded-md border border-gray-300 bg-white px-2 py-2 text-gray-700 hover:bg-gray-50 disabled:opacity-50"
                >
                  +
                </button>
              </div>
              {errors.children && (
                <p id="children-error" className="mt-1 text-sm text-red-600" role="alert">
                  {errors.children}
                </p>
              )}
            </div>

            <div>
              <label htmlFor="rooms" className="mb-1 block text-sm font-medium text-gray-700">
                Rooms
              </label>
              <div className="flex items-stretch gap-2">
                <button
                  type="button"
                  onClick={() => setRooms((r) => clampInt(r - 1, MIN_ROOMS, MAX_ROOMS))}
                  disabled={isSearching || rooms <= MIN_ROOMS}
                  aria-label="Decrease rooms"
                  className="flex w-11 items-center justify-center rounded-md border border-gray-300 bg-white px-2 py-2 text-gray-700 hover:bg-gray-50 disabled:opacity-50"
                >
                  −
                </button>
                <input
                  id="rooms"
                  inputMode="numeric"
                  type="number"
                  min={MIN_ROOMS}
                  max={MAX_ROOMS}
                  step={1}
                  value={rooms}
                  onChange={(e) => {
                    const nextRaw = Number.parseInt(e.target.value, 10);
                    setRooms(Number.isNaN(nextRaw) ? MIN_ROOMS : clampInt(nextRaw, MIN_ROOMS, MAX_ROOMS));
                  }}
                  className="w-full rounded-md border border-gray-300 px-3 py-2 text-center text-gray-900 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                  aria-invalid={Boolean(errors.rooms)}
                  aria-describedby={errors.rooms ? "rooms-error" : undefined}
                />
                <button
                  type="button"
                  onClick={() => setRooms((r) => clampInt(r + 1, MIN_ROOMS, MAX_ROOMS))}
                  disabled={isSearching || rooms >= MAX_ROOMS}
                  aria-label="Increase rooms"
                  className="flex w-11 items-center justify-center rounded-md border border-gray-300 bg-white px-2 py-2 text-gray-700 hover:bg-gray-50 disabled:opacity-50"
                >
                  +
                </button>
              </div>
              {errors.rooms && (
                <p id="rooms-error" className="mt-1 text-sm text-red-600" role="alert">
                  {errors.rooms}
                </p>
              )}
            </div>
          </div>
        </div>
      </div>
      <button
        type="submit"
        disabled={isSearching}
        className="mt-6 w-full rounded-md bg-blue-600 px-4 py-2 font-medium text-white hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2"
      >
        {isSearching ? "Searching…" : "Search hotels"}
      </button>
    </form>
  );
}
