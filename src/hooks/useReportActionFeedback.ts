/** Keeps the report's result visible across header layout changes, even when it has no next action. */

import HapticFeedback from '@libs/HapticFeedback';
import {getMostRecentActiveDEWApproveFailedAction} from '@libs/ReportActionsUtils';

import {clearPendingExpenseAction} from '@userActions/IOU/ReportWorkflow';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {ReportActions, ReportMetadata} from '@src/types/onyx';

import type {OnyxEntry} from 'react-native-onyx';

import {useEffect, useState} from 'react';
import {useOnyx as useLiveOnyx} from 'react-native-onyx';

type ReportFeedbackAction = 'approve' | 'pay' | 'submit';
type Feedback = {action: ReportFeedbackAction; validationID?: string; markedAsDone?: boolean; failed?: boolean};

const validationSelector = (metadata: OnyxEntry<ReportMetadata>) => metadata?.lastExpenseValidation;
const noBlockedApproval = () => false;
const hasBlockedApprovalSelector = (actions: OnyxEntry<ReportActions>) => !!getMostRecentActiveDEWApproveFailedAction(actions);

function useReportActionFeedback(reportID: string | undefined) {
    const [feedback, setFeedback] = useState<Feedback>();
    const [validation] = useLiveOnyx(`${ONYXKEYS.COLLECTION.REPORT_METADATA}${reportID}`, {selector: validationSelector});
    const [hasBlockedApproval] = useLiveOnyx(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`, {
        selector: feedback?.action === 'approve' && feedback.validationID ? hasBlockedApprovalSelector : noBlockedApproval,
    });

    // An older response and an empty initial pending state both precede confirmation for this action.
    if (feedback?.validationID && validation?.completedID === feedback.validationID) {
        const failed = validation.successfulID !== feedback.validationID || (feedback.action === 'approve' && !!hasBlockedApproval);
        setFeedback({action: feedback.action, markedAsDone: feedback.markedAsDone, failed});
    }

    useEffect(() => {
        if (!feedback || feedback.validationID) {
            return;
        }
        if (feedback.failed) {
            if (feedback.action === 'submit') {
                clearPendingExpenseAction(reportID);
            }
            return;
        }
        const timer = setTimeout(() => setFeedback(undefined), CONST.REPORT_ACTION_FEEDBACK_DURATION);
        return () => clearTimeout(timer);
    }, [feedback, reportID]);

    const start = (action: ReportFeedbackAction, validationID?: string, markedAsDone?: boolean) => {
        HapticFeedback.longPress();
        setFeedback({action, validationID, markedAsDone});
    };

    return {
        feedback: feedback?.failed ? undefined : feedback,
        isFeedbackLoading: !!feedback?.validationID,
        startAnimation: () => start('pay'),
        startApprovedAnimation: (validationID?: string) => start('approve', validationID),
        startSubmittingAnimation: (validationID?: string, markedAsDone?: boolean) => start('submit', validationID, markedAsDone),
        stopAnimation: () => setFeedback(undefined),
    };
}

export default useReportActionFeedback;
export type {ReportFeedbackAction};
