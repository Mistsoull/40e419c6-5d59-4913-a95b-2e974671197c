import { useState } from 'react';
import { usePreferences } from './hooks/usePreferences';
import { PinGate } from './ui/PinGate';
import { CallScreen } from './ui/CallScreen';

interface SessionState {
  roomName: string;
  pin: string;
}

export function App() {
  const [session, setSession] = useState<SessionState | null>(null);
  const { language, setLanguage, theme, setTheme, t } = usePreferences();

  if (!session) {
    return (
      <PinGate
        language={language}
        onChangeLanguage={setLanguage}
        theme={theme}
        onChangeTheme={setTheme}
        t={t}
        onAuthenticated={(roomName, pin) => {
          setSession({ roomName, pin });
        }}
      />
    );
  }

  return (
    <CallScreen
      roomName={session.roomName}
      pin={session.pin}
      language={language}
      onChangeLanguage={setLanguage}
      theme={theme}
      onChangeTheme={setTheme}
      t={t}
      onExit={() => setSession(null)}
    />
  );
}

export default App;
