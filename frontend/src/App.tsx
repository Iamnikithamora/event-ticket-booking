import { useEffect, useState } from "react";
const API = "http://localhost:5000/api";
type User = {
  id: number;
  name: string;
  email: string;
  role: string;
};
type EventItem = {
  id: number;
  eventCode: string;
  name: string;
  venue: string;
  category: string;
  dateTime: string;
  ticketPrice: number;
  availableSeats: number;
};
type Booking = {
  id: number;
  tickets: number;
  totalPrice: number;
  status: string;
  event: EventItem;
};
type EventForm = {
  eventCode: string;
  name: string;
  venue: string;
  category: string;
  dateTime: string;
  ticketPrice: number;
  availableSeats: number;
};
const emptyForm: EventForm = {
  eventCode: "",
  name: "",
  venue: "",
  category: "concert",
  dateTime: "",
  ticketPrice: 0,
  availableSeats: 100
};
const inputStyle =
  "w-full border border-gray-300 rounded-lg p-3 mb-3 text-gray-900";
const buttonStyle =
  "bg-indigo-600 hover:bg-indigo-700 text-white px-5 py-3 rounded-lg disabled:opacity-50";
function App() {
  const [token, setToken] = useState(
    () => sessionStorage.getItem("token") || ""
  );
  const [user, setUser] = useState<User | null>(() => {
    try {
      const value = sessionStorage.getItem("user");
      return value ? JSON.parse(value) as User : null;
    } catch {
      return null;
    }
  });
  const [page, setPage] = useState("events");
  const [registerMode, setRegisterMode] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [events, setEvents] = useState<EventItem[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");
  const [form, setForm] = useState<EventForm>({ ...emptyForm });
  const [editingId, setEditingId] = useState<number | null>(null);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const money = (value: number) =>
    new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR"
    }).format(value / 100);
  const formatDate = (value: string) =>
    new Date(value).toLocaleString("en-IN");
  async function api(path: string, options: RequestInit = {}) {
    const response = await fetch(API + path, {
      ...options,
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...options.headers
      }
    });
    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.error || "Request failed");
    }
    return data;
  }
  async function loadEvents() {
    try {
      const data: EventItem[] = await api("/events");
      setEvents(data);
    } catch (error) {
      setMessage((error as Error).message);
    }
  }
  async function loadBookings() {
    try {
      const data: Booking[] = await api("/bookings/me");
      setBookings(data);
    } catch (error) {
      setMessage((error as Error).message);
    }
  }
  useEffect(() => {
    if (token && user) {
      void loadEvents();
    }
  }, [token, user]);
  useEffect(() => {
    if (token && page === "bookings") {
      void loadBookings();
    }
  }, [token, page]);
  async function handleAuth(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setMessage("");
    try {
      if (registerMode) {
        await api("/auth/register", {
          method: "POST",
          body: JSON.stringify({ name, email, password })
        });
        setRegisterMode(false);
        setMessage("Registration successful. Please log in.");
      } else {
        const data = await api("/auth/login", {
          method: "POST",
          body: JSON.stringify({ email, password })
        });
        sessionStorage.setItem("token", data.token);
        sessionStorage.setItem("user", JSON.stringify(data.user));
        setToken(data.token);
        setUser(data.user);
        setPage("events");
      }
    } catch (error) {
      setMessage((error as Error).message);
    } finally {
      setBusy(false);
    }
  }
  function logout() {
    sessionStorage.removeItem("token");
    sessionStorage.removeItem("user");
    setToken("");
    setUser(null);
    setEvents([]);
    setBookings([]);
    setPage("events");
    setMessage("");
  }
  async function bookEvent(event: EventItem) {
    const answer = window.prompt(
      `How many tickets for ${event.name}?`,
      "1"
    );
    if (answer === null) return;
    const tickets = Number(answer);
    if (
      !Number.isSafeInteger(tickets) ||
      tickets < 1 ||
      tickets > event.availableSeats
    ) {
      setMessage("Enter a valid ticket count.");
      return;
    }
    setBusy(true);
    try {
      await api(`/events/${event.id}/book`, {
        method: "POST",
        body: JSON.stringify({ tickets })
      });
      setMessage("Booking successful!");
      await loadEvents();
    } catch (error) {
      setMessage((error as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function cancelBooking(id: number) {
    if (!window.confirm("Cancel this booking?")) return;
    try {
      await api(`/bookings/${id}/cancel`, {
        method: "POST"
      });
      setMessage("Booking cancelled.");
      await loadBookings();
      await loadEvents();
    } catch (error) {
      setMessage((error as Error).message);
    }
  }
  async function saveEvent(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!form.dateTime) {
      setMessage("Select an event date.");
      return;
    }
    setBusy(true);
    try {
      const payload = {
        ...form,
        dateTime: new Date(form.dateTime).toISOString()
      };
      await api(
        editingId ? `/events/${editingId}` : "/events",
        {
          method: editingId ? "PUT" : "POST",
          body: JSON.stringify(payload)
        }
      );
      setMessage(editingId ? "Event updated." : "Event created.");
      setEditingId(null);
      setForm({ ...emptyForm });
      await loadEvents();
    } catch (error) {
      setMessage((error as Error).message);
    } finally {
      setBusy(false);
    }
  }
  function editEvent(event: EventItem) {
    const date = new Date(event.dateTime);
    const local = new Date(
      date.getTime() - date.getTimezoneOffset() * 60000
    ).toISOString().slice(0, 16);
    setForm({
      eventCode: event.eventCode,
      name: event.name,
      venue: event.venue,
      category: event.category,
      dateTime: local,
      ticketPrice: event.ticketPrice,
      availableSeats: event.availableSeats
    });
    setEditingId(event.id);
    setPage("admin");
    window.scrollTo(0, 0);
  }
  async function deleteEvent(id: number) {
    if (!window.confirm("Delete this event?")) return;
    try {
      await api(`/events/${id}`, { method: "DELETE" });
      setMessage("Event deleted.");
      await loadEvents();
    } catch (error) {
      setMessage((error as Error).message);
    }
  }
  async function addSeats(id: number) {
    const answer = window.prompt("Number of seats to add:");
    if (answer === null) return;
    const seats = Number(answer);
    if (!Number.isSafeInteger(seats) || seats < 1) {
      setMessage("Enter a positive whole number.");
      return;
    }
    try {
      await api(`/events/${id}/add-seats`, {
        method: "POST",
        body: JSON.stringify({ seats })
      });
      setMessage("Seats added.");
      await loadEvents();
    } catch (error) {
      setMessage((error as Error).message);
    }
  }
  const visibleEvents = events.filter(event => {
    const query = search.toLowerCase();
    return (
      (
        event.name.toLowerCase().includes(query) ||
        event.venue.toLowerCase().includes(query)
      ) &&
      (!category || event.category === category)
    );
  });
  if (!token || !user) {
    return (
      <main className="min-h-screen bg-gradient-to-br from-indigo-900 to-purple-700 flex items-center justify-center p-4">
        <section className="bg-white rounded-2xl shadow-xl p-8 w-full max-w-md">
          <div className="text-center mb-8">
            <div className="text-5xl mb-3">🎟️</div>
            <h1 className="text-3xl font-bold text-indigo-700">
              EventSphere
            </h1>
            <p className="text-gray-500 mt-2">
              Discover and book amazing events
            </p>
          </div>
          <h2 className="text-xl font-bold mb-5">
            {registerMode ? "Create Account" : "Welcome Back"}
          </h2>
          <form onSubmit={handleAuth}>
            {registerMode && (
              <input
                className={inputStyle}
                placeholder="Full Name"
                value={name}
                onChange={e => setName(e.target.value)}
                required
              />
            )}
            <input
              className={inputStyle}
              type="email"
              placeholder="Email"
              value={email}
              onChange={e => setEmail(e.target.value)}
              required
            />
            <input
              className={inputStyle}
              type="password"
              placeholder="Password"
              value={password}
              onChange={e => setPassword(e.target.value)}
              required
            />
            <button
              className={`${buttonStyle} w-full`}
              disabled={busy}
            >
              {busy ? "Please wait..." :
                registerMode ? "Register" : "Login"}
            </button>
          </form>
          {message && (
            <p role="status" className="mt-4 text-sm text-indigo-700">
              {message}
            </p>
          )}
          <button
            type="button"
            className="mt-6 w-full text-indigo-600 font-semibold"
            onClick={() => {
              setRegisterMode(!registerMode);
              setMessage("");
            }}
          >
            {registerMode
              ? "Already registered? Login"
              : "New user? Create an account"}
          </button>
        </section>
      </main>
    );
  }
  return (
    <div className="min-h-screen bg-gray-50 text-gray-900">
      <header className="bg-white shadow-sm">
        <div className="max-w-6xl mx-auto px-5 py-5 flex flex-wrap justify-between items-center gap-4">
          <h1 className="text-2xl font-bold text-indigo-700">
            🎟️ EventSphere
          </h1>
          <nav className="flex flex-wrap gap-3">
            <button onClick={() => setPage("events")}>
              Events
            </button>
            <button onClick={() => setPage("bookings")}>
              My Bookings
            </button>
            {user.role === "ADMIN" && (
              <button onClick={() => setPage("admin")}>
                Admin
              </button>
            )}
            <button
              className="text-red-600"
              onClick={logout}
            >
              Logout
            </button>
          </nav>
        </div>
      </header>
      <main className="max-w-6xl mx-auto px-5 py-8">
        <p className="mb-5 text-gray-600">
          Welcome, {user.name}!
        </p>
        {message && (
          <div role="status" className="mb-6 bg-indigo-50 border border-indigo-200 rounded-xl p-4">
            {message}
            <button
              className="ml-4 text-indigo-700 font-bold"
              onClick={() => setMessage("")}
            >
              Dismiss
            </button>
          </div>
        )}
        {page === "events" && (
          <>
            <section className="bg-gradient-to-r from-indigo-800 to-purple-700 text-white rounded-2xl p-8 mb-8">
              <h2 className="text-4xl font-bold mb-3">
                Find Your Next Experience
              </h2>
              <p>
                Discover concerts, conferences, sports and theatre events.
              </p>
            </section>
            <h2 className="text-2xl font-bold mb-5">
              Upcoming Events
            </h2>
            <div className="grid md:grid-cols-2 gap-4 mb-8">
              <input
                className={inputStyle}
                placeholder="Search events or venues"
                value={search}
                onChange={e => setSearch(e.target.value)}
              />
              <select
                className={inputStyle}
                value={category}
                onChange={e => setCategory(e.target.value)}
              >
                <option value="">All Categories</option>
                <option value="concert">Concert</option>
                <option value="conference">Conference</option>
                <option value="sports">Sports</option>
                <option value="theatre">Theatre</option>
              </select>
            </div>
            {visibleEvents.length === 0 && (
              <p className="bg-white rounded-xl p-8 text-center">
                No upcoming events found.
              </p>
            )}
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
              {visibleEvents.map(event => {
                const unavailable =
                  event.availableSeats < 1 ||
                  new Date(event.dateTime) <= new Date();
                return (
                  <article
                    key={event.id}
                    className="bg-white rounded-2xl shadow-sm overflow-hidden"
                  >
                    <div className="bg-indigo-600 text-white text-center p-10 text-5xl">
                      🎫
                    </div>
                    <div className="p-6">
                      <span className="text-xs uppercase text-indigo-600 font-bold">
                        {event.category}
                      </span>
                      <h3 className="text-xl font-bold mt-3">
                        {event.name}
                      </h3>
                      <p className="text-gray-500 mt-3">
                        📍 {event.venue}
                      </p>
                      <p className="text-gray-500 mt-2">
                        📅 {formatDate(event.dateTime)}
                      </p>
                      <p className="text-gray-500 mt-2">
                        {event.availableSeats} seats available
                      </p>
                      <p className="text-2xl font-bold text-indigo-700 mt-5">
                        {money(event.ticketPrice)}
                      </p>
                      <button
                        className={`${buttonStyle} w-full mt-4`}
                        disabled={unavailable || busy}
                        onClick={() => void bookEvent(event)}
                      >
                        {unavailable ? "Unavailable" : "Book Tickets"}
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          </>
        )}
        {page === "bookings" && (
          <>
            <h2 className="text-3xl font-bold mb-6">
              My Bookings
            </h2>
            {bookings.length === 0 && (
              <p>No bookings found.</p>
            )}
            <div className="space-y-4">
              {bookings.map(booking => (
                <div
                  key={booking.id}
                  className="bg-white rounded-xl p-6 shadow-sm"
                >
                  <h3 className="text-xl font-bold">
                    {booking.event.name}
                  </h3>
                  <p className="mt-2">
                    Tickets: {booking.tickets}
                  </p>
                  <p>Total: {money(booking.totalPrice)}</p>
                  <p>Status: {booking.status}</p>
                  {booking.status === "CONFIRMED" &&
                    new Date(booking.event.dateTime) > new Date() && (
                      <button
                        className="mt-4 text-red-600 font-semibold"
                        onClick={() => void cancelBooking(booking.id)}
                      >
                        Cancel Booking
                      </button>
                    )}
                </div>
              ))}
            </div>
          </>
        )}
        {page === "admin" && user.role === "ADMIN" && (
          <>
            <h2 className="text-3xl font-bold mb-6">
              Admin Dashboard
            </h2>
            <form
              onSubmit={saveEvent}
              className="bg-white rounded-2xl p-6 shadow-sm mb-8 grid md:grid-cols-2 gap-4"
            >
              <input
                className={inputStyle}
                placeholder="Event Code"
                value={form.eventCode}
                required
                onChange={e => setForm({
                  ...form,
                  eventCode: e.target.value
                })}
              />
              <input
                className={inputStyle}
                placeholder="Event Name"
                value={form.name}
                required
                onChange={e => setForm({
                  ...form,
                  name: e.target.value
                })}
              />
              <input
                className={inputStyle}
                placeholder="Venue"
                value={form.venue}
                required
                onChange={e => setForm({
                  ...form,
                  venue: e.target.value
                })}
              />
              <select
                className={inputStyle}
                value={form.category}
                onChange={e => setForm({
                  ...form,
                  category: e.target.value
                })}
              >
                <option value="concert">Concert</option>
                <option value="conference">Conference</option>
                <option value="sports">Sports</option>
                <option value="theatre">Theatre</option>
              </select>
              <input
                className={inputStyle}
                type="datetime-local"
                value={form.dateTime}
                required
                onChange={e => setForm({
                  ...form,
                  dateTime: e.target.value
                })}
              />
              <input
                className={inputStyle}
                type="number"
                min="0"
                step="1"
                placeholder="Ticket Price (paise)"
                value={form.ticketPrice}
                onChange={e => setForm({
                  ...form,
                  ticketPrice: Number(e.target.value)
                })}
              />
              <input
                className={inputStyle}
                type="number"
                min="0"
                step="1"
                placeholder="Available Seats"
                value={form.availableSeats}
                onChange={e => setForm({
                  ...form,
                  availableSeats: Number(e.target.value)
                })}
              />
              <div className="flex gap-3">
                <button className={buttonStyle} disabled={busy}>
                  {editingId ? "Update Event" : "Create Event"}
                </button>
                {editingId !== null && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingId(null);
                      setForm({ ...emptyForm });
                    }}
                  >
                    Cancel Edit
                  </button>
                )}
              </div>
            </form>
            <h3 className="text-2xl font-bold mb-4">
              Manage Events
            </h3>
            <div className="space-y-3">
              {events.map(event => (
                <div
                  key={event.id}
                  className="bg-white p-5 rounded-xl flex flex-wrap justify-between gap-4"
                >
                  <div>
                    <strong>{event.name}</strong>
                    <p>{event.availableSeats} seats</p>
                  </div>
                  <div className="flex gap-3">
                    <button onClick={() => editEvent(event)}>
                      Edit
                    </button>
                    <button onClick={() => void addSeats(event.id)}>
                      Add Seats
                    </button>
                    <button
                      className="text-red-600"
                      onClick={() => void deleteEvent(event.id)}
                    >
                      Delete
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </main>
    </div>
  );
}
export default App;
