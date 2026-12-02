import useReportActionFeedback from '@hooks/useReportActionFeedback';

import React, {createContext, useContext} from 'react';

type PaymentAnimationsContextType = ReturnType<typeof useReportActionFeedback>;

const PaymentAnimationsContext = createContext<PaymentAnimationsContextType | null>(null);

function usePaymentAnimationsContext(): PaymentAnimationsContextType {
    const context = useContext(PaymentAnimationsContext);
    if (!context) {
        throw new Error('usePaymentAnimationsContext must be used within a PaymentAnimationsProvider');
    }
    return context;
}

type PaymentAnimationsProviderProps = {children: React.ReactNode; reportID: string | undefined};

function PaymentAnimationsProvider({children, reportID}: PaymentAnimationsProviderProps) {
    const animations = useReportActionFeedback(reportID);
    return <PaymentAnimationsContext.Provider value={animations}>{children}</PaymentAnimationsContext.Provider>;
}

export {PaymentAnimationsProvider, usePaymentAnimationsContext};
