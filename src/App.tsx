import { useState } from 'react';
import { PinGate } from './ui/PinGate';
import { CallScreen } from './ui/CallScreen';

interface SessionState {
  roomName: string;
  pin: string;
}

export function App() {
  const [session, setSession] = useState<SessionState | null>(null);

  if (!session) {
    return (
      <PinGate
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
      onExit={() => setSession(null)}
    />
  );
}

export default App;
