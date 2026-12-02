/** Displays the workflow result in the report header's primary action slot. */

import Button from '@components/Button';

import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import type {ReportFeedbackAction} from '@hooks/useReportActionFeedback';
import useStyleUtils from '@hooks/useStyleUtils';

import CONST from '@src/CONST';

import React from 'react';
import {View} from 'react-native';

type ReportActionResultButtonProps = {
    action: ReportFeedbackAction;
    isLoading: boolean;
    markedAsDone?: boolean;
    /** Keeps the neighboring controls in place while the result replaces the action button. */
    minWidth: number;
};

function ReportActionResultButton({action, isLoading, markedAsDone, minWidth}: ReportActionResultButtonProps) {
    const StyleUtils = useStyleUtils();
    const {translate} = useLocalize();
    const icons = useMemoizedLazyExpensifyIcons(['ThumbsUp', 'Checkmark', 'Send']);

    let icon = icons.Send;
    let text = translate(markedAsDone ? 'common.markedAsDoneStatus' : 'common.submitted');
    if (action === 'approve') {
        icon = icons.ThumbsUp;
        text = translate('iou.approved');
    } else if (action === 'pay') {
        icon = icons.Checkmark;
        text = translate('iou.paymentComplete');
    }

    return (
        <View style={StyleUtils.getMinimumWidth(minWidth)}>
            <Button
                variant={CONST.BUTTON_VARIANT.SUCCESS}
                isLoading={isLoading}
                isDisabled
                stayNormalOnDisable
            >
                {!isLoading && <Button.Icon src={icon} />}
                <Button.Text>{isLoading ? translate(action === 'approve' ? 'common.approve' : 'common.submit') : text}</Button.Text>
            </Button>
        </View>
    );
}

export default ReportActionResultButton;
