import {ReactNode, Reducer, useEffect, useReducer, useRef, useState} from "react";
import {Actions, appReducer, AppState, initialState, Modals, ticketKey} from "../utils/state.ts";
import {Contacts, FilmAPI, IFilmAPI, Movie} from "../utils/api.ts";
import {API_URL, CDN_URL} from "../utils/constants.ts";
import {Button} from "../components/Button/Button.tsx";

const flow : Record<Modals, { next: Modals | null, prev: Modals | null }> = {
    'schedule': { next: 'places', prev: null },
    'places': { next: 'basket', prev: 'schedule' },
    'basket': { next: 'contacts', prev: 'places' },
    'contacts': { next: 'success', prev: 'basket' },
    'success': { next: null, prev: 'contacts' }
};

export function useAppState() {
    const [state, dispatch] = useReducer<Reducer<AppState, Actions>>(appReducer, initialState);
    const [isBooking, setIsBooking] = useState(false);

    const api = useRef<IFilmAPI>(new FilmAPI(
        CDN_URL,
        API_URL
    ));

    const preview = state.films.find(film => film.id === state.selectedFilm);
    const session = state.schedule.find(session => session.id === state.selectedSession);
    const basket = state.basket.map(ticket => {
        const title = state.films.find(film => film.id === ticket.film)?.title;
        const session = `${ticket.day} ${ticket.time}`;
        return {
            id: ticketKey(ticket),
            place: `${ticket.row} ряд, ${ticket.seat} место`,
            price: `${ticket.price}₽`,
            session: title ? `${title}, ${session}` : session
        };
    });

    const setFilms = (items: Movie[]) => dispatch({ type: 'setFilms', payload: items });
    const setSelectedFilm = (id: string) => dispatch({ type: 'selectFilm', payload: id });
    const selectSession = (id: string) => dispatch({ type: 'selectSession', payload: id });
    const selectPlace = (place: string) => dispatch({ type: 'addToBasket', payload: place });
    const removeTicket = (id: string) => dispatch({ type: 'removeFromBasket', payload: id });
    const closeModal = () => dispatch({ type: 'closeModal' });
    const setContacts = (contacts: Contacts) => dispatch({ type: 'setContacts', payload: contacts });

    const orderTickets = async () => {
        setIsBooking(true);
        dispatch({ type: 'setError', payload: '' });
        try {
            await api.current.orderTickets({
                email: state.contacts.email,
                phone: state.contacts.phone,
                tickets: state.basket
            });
            dispatch({ type: 'clearBasket' });
            dispatch({ type: 'openModal', payload: 'success' });
        } catch (error) {
            const message = typeof error === 'string' ? error : 'Не удалось оформить заказ';
            dispatch({ type: 'setError', payload: message });
        } finally {
            setIsBooking(false);
        }
    };

    const go = (direction: 'next' | 'prev') => () => {
        if (state.modal) {
            const next = flow[state.modal][direction];
            if (next) dispatch({ type: 'openModal', payload: next });
            else dispatch({ type: 'closeModal' });
        }
    };

    const getAction = () => {
        const actions: Record<Modals, ReactNode | null> = {
            'schedule': <Button
                label={"Выбрать места"}
                onClick={go('next')}
                disabled={!state.selectedSession}
            />,
            'places': <Button
                label={"В корзину"}
                onClick={go('next')}
                disabled={state.basket.length === 0}
            />,
            'basket': <Button
                label={"Оформить заказ"}
                onClick={go('next')}
                disabled={state.basket.length === 0}
            />,
            'contacts': <Button
                label={isBooking ? "Бронируем…" : "Оплатить"}
                onClick={orderTickets}
                disabled={isBooking || !state.contacts.email || !state.contacts.phone}
            />,
            'success': null
        };

        return actions[state.modal!];
    };

    const handleOpenBasket = () => {
        dispatch({ type: 'openModal', payload: 'basket' });
    };
    const handleOpenFilm = () => {
        const film = state.selectedFilm;
        if (film) {
            api.current.getFilmSchedule(film).then(sessions => {
                dispatch({ type: 'setSchedule', payload: { film, sessions } });
            });
        }
    };

    useEffect(() => {
        api.current.getFilms().then(setFilms);
    }, []);

    return {
        state,
        data: {
            preview,
            session,
            basket
        },
        handlers: {
            setSelectedFilm,
            selectSession,
            selectPlace,
            removeTicket,
            closeModal,
            setContacts,
            handleOpenBasket,
            handleOpenFilm,
            getAction,
            go
        }
    };
}
