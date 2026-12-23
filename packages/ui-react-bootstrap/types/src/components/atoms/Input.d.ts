/**
 * Bootstrap Input wrapper with mask support.
 */
declare function Input({ type, mask, label, help, ...props }: {
    [x: string]: any;
    type?: string;
    mask: any;
    label: any;
    help: any;
}): import("react/jsx-runtime").JSX.Element;
declare namespace Input {
    namespace propTypes {
        let type: any;
        let placeholder: any;
        let as: any;
        let style: any;
    }
}
export default Input;
