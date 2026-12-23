/**
 * Bootstrap Button wrapper for declarative UI.
 */
declare function Button({ variant, size, outline, disabled, isLoading, icon, iconRight, children, style, ...props }: {
    [x: string]: any;
    variant?: string;
    size?: string;
    outline?: boolean;
    disabled?: boolean;
    isLoading?: boolean;
    icon: any;
    iconRight?: boolean;
    children: any;
    style: any;
}): import("react/jsx-runtime").JSX.Element;
declare namespace Button {
    namespace propTypes {
        let variant: any;
        let size: any;
        let outline: any;
        let disabled: any;
        let children: any;
        let style: any;
    }
}
export default Button;
