export interface Message {
  id: string;
  name: string;
  email: string;
  content: string;
  timestamp: string;
}

export interface Game {
  id: string;
  title: string;
  genre: string;
  description: string;
  rating: number;
  players: string;
  status: "playable" | "coming_soon";
  clicksRequired?: number;
}
