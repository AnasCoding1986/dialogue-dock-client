// Checks that nobody pays and then loses the membership, or is asked to pay twice.
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import CheckoutForm from '../src/Pages/Membership/CheckoutForm';

const mocks = vi.hoisted(() => ({
    navigate: vi.fn(),
    invalidateQueries: vi.fn(),
    alert: vi.fn(),
    api: { post: vi.fn(), patch: vi.fn() },
    stripe: { createPaymentMethod: vi.fn(), confirmCardPayment: vi.fn() },
    elements: { getElement: () => ({}) },
    queryClient: null,
    user: { email: 'a@x.com', displayName: 'A' },
}));
mocks.queryClient = { invalidateQueries: mocks.invalidateQueries };
vi.mock('react-router-dom', () => ({ useNavigate: () => mocks.navigate }));
vi.mock('@tanstack/react-query', () => ({ useQueryClient: () => mocks.queryClient }));
vi.mock('sweetalert2', () => ({ default: { fire: mocks.alert } }));
vi.mock('../src/Hooks/useAxiosSecure', () => ({ default: () => mocks.api }));
vi.mock('../src/Hooks/useAuth', () => ({ default: () => ({ user: mocks.user }) }));
vi.mock('@stripe/react-stripe-js', () => ({
    CardElement: () => null,
    useStripe: () => mocks.stripe,
    useElements: () => mocks.elements,
}));

const refused = (status, message) => Object.assign(new Error(String(status)), { response: { status, data: { message } } });
const form = () => document.querySelector('form');
const submitButton = () => document.querySelector('button[type="submit"]');
const pay = async () => {
    render(<CheckoutForm />);
    await waitFor(() => expect(submitButton().disabled).toBe(false));
    fireEvent.submit(form());
};

beforeEach(() => {
    vi.resetAllMocks();
    vi.spyOn(console, 'error').mockImplementation(() => {});
    mocks.api.post.mockResolvedValue({ data: { clientSecret: 'secret' } });
    mocks.api.patch.mockResolvedValue({ data: {} });
    mocks.stripe.createPaymentMethod.mockResolvedValue({});
    mocks.stripe.confirmCardPayment.mockResolvedValue({ paymentIntent: { id: 'pi_1', status: 'succeeded' } });
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

test('a successful payment activates the membership', async () => {
    await pay();
    await waitFor(() => expect(mocks.alert).toHaveBeenCalledWith(expect.objectContaining({ title: 'Welcome to Gold!' })));
    expect(mocks.api.patch).toHaveBeenCalledWith('/users/a@x.com', { paymentIntentId: 'pi_1' }, { keepPage: true });
});

test('a short server problem is retried', async () => {
    mocks.api.patch.mockRejectedValueOnce(refused(500));
    await pay();
    await waitFor(() => expect(mocks.alert).toHaveBeenCalledWith(expect.objectContaining({ icon: 'success' })), { timeout: 4000 });
    expect(mocks.api.patch).toHaveBeenCalledTimes(2);
});

test('when the membership cannot be saved, the payment ID is shown and paying again is blocked', async () => {
    mocks.api.patch.mockRejectedValue(refused(402));
    await pay();
    expect((await screen.findByRole('alert')).textContent).toContain('pi_1');
    expect(submitButton().disabled).toBe(true);
    expect(mocks.alert).not.toHaveBeenCalled();

    mocks.api.patch.mockResolvedValue({ data: {} });
    fireEvent.click(screen.getByText('Try to activate again'));
    await waitFor(() => expect(mocks.alert).toHaveBeenCalledWith(expect.objectContaining({ title: 'Welcome to Gold!' })));
    expect(mocks.stripe.confirmCardPayment).toHaveBeenCalledTimes(1);
});

test('a payment already completed in another tab still counts', async () => {
    mocks.stripe.confirmCardPayment.mockResolvedValue({ error: { message: 'already done', payment_intent: { id: 'pi_2', status: 'succeeded' } } });
    await pay();
    await waitFor(() => expect(mocks.api.patch).toHaveBeenCalledWith('/users/a@x.com', { paymentIntentId: 'pi_2' }, { keepPage: true }));
});

test('a declined card does not activate anything', async () => {
    mocks.stripe.confirmCardPayment.mockResolvedValue({ error: { message: 'Your card was declined.' } });
    await pay();
    expect(await screen.findByText('Your card was declined.')).toBeTruthy();
    expect(mocks.api.patch).not.toHaveBeenCalled();
});

test('an existing member cannot pay again', async () => {
    mocks.api.post.mockRejectedValue(refused(409, 'You already have a Gold membership.'));
    render(<CheckoutForm />);
    expect(await screen.findByText('You already have a Gold membership.')).toBeTruthy();
    expect(submitButton().disabled).toBe(true);
});
