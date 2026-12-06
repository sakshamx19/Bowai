import { useState } from 'react';
import { Header } from './components/Header';
import { TabBar } from './components/TabBar';
import { useI18n } from './i18n';
import { loadPlace, savePlace, type Place } from './lib/location';
import { useRoute, type Route } from './lib/route';
import { CropsScreen } from './screens/CropsScreen';
import { HelpScreen } from './screens/HelpScreen';
import { HomeScreen } from './screens/HomeScreen';
import { LanguageScreen } from './screens/LanguageScreen';
import { LocationScreen } from './screens/LocationScreen';

/** First visit: language → location → Home. Return visit: straight to Home. */
export default function App() {
  const { hasChosen } = useI18n();
  const [place, setPlace] = useState<Place | null>(loadPlace);
  const [route, go] = useRoute();
  // After picking a new place, go back to the tab the farmer came from.
  const [returnTo, setReturnTo] = useState<Route>('home');

  if (!hasChosen) return <LanguageScreen />;

  const choosingPlace = !place || route === 'location';
  const pick = (p: Place) => {
    savePlace(p);
    setPlace(p);
    go(returnTo);
  };
  const changePlace = (from: Route) => () => {
    setReturnTo(from);
    go('location');
  };

  return (
    <div className="flex min-h-dvh flex-col">
      <Header />
      <main className={`mx-auto w-full max-w-md flex-1 px-4 pt-4 ${choosingPlace ? 'pb-8' : 'pb-28'}`}>
        {choosingPlace ? (
          <LocationScreen current={place ?? undefined} onPick={pick} onCancel={place ? () => go(returnTo) : undefined} />
        ) : route === 'crops' ? (
          <CropsScreen place={place} onChangePlace={changePlace('crops')} />
        ) : route === 'help' ? (
          <HelpScreen />
        ) : (
          <HomeScreen place={place} onChangePlace={changePlace('home')} />
        )}
      </main>
      {!choosingPlace && <TabBar route={route} go={go} />}
    </div>
  );
}
