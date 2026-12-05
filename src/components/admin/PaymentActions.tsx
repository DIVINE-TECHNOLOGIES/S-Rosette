import { markCodPaidAction, markRefundedAction, rejectPaymentAction, verifyPaymentAction } from "@/app/admin/actions";

type P = {
  paymentId: string;
  orderId: string;
  method: "upi" | "cod";
  status: string;
  orderStatus: string;
  hasReference: boolean;
  returnTo: string;
};

/** Server-rendered action buttons. The database re-validates every transition. */
export function PaymentActions({ paymentId, orderId, method, status, orderStatus, hasReference, returnTo }: P) {
  const cancelled = orderStatus === "cancelled";
  const hidden = (
    <>
      <input type="hidden" name="paymentId" value={paymentId} />
      <input type="hidden" name="orderId" value={orderId} />
      <input type="hidden" name="returnTo" value={returnTo} />
    </>
  );
  return (
    <div className="flex flex-col gap-2">
      {method === "upi" && status === "submitted" && hasReference && !cancelled && (
        <>
          <form action={verifyPaymentAction}>
            {hidden}
            <button className="btn" type="submit">Approve payment</button>
          </form>
          <form action={rejectPaymentAction} className="flex gap-2">
            {hidden}
            <input name="reason" required minLength={3} maxLength={500} placeholder="Reason for rejecting" aria-label="Rejection reason" className="field" />
            <button className="btn btn-outline" type="submit">Reject</button>
          </form>
        </>
      )}
      {method === "cod" && status === "pending" && !cancelled && (
        <form action={markCodPaidAction}>
          {hidden}
          <button className="btn btn-outline" type="submit">Mark COD collected</button>
        </form>
      )}
      {status === "paid" && (
        <form action={markRefundedAction}>
          {hidden}
          <button className="underline text-xs" type="submit">Mark as refunded</button>
        </form>
      )}
    </div>
  );
}
