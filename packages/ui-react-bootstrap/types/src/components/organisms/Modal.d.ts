declare function Modal({ isOpen, onClose, children, ...props }: {
    [x: string]: any;
    isOpen: any;
    onClose: any;
    children: any;
}): import("react/jsx-runtime").JSX.Element;
declare namespace Modal {
    namespace propTypes {
        let isOpen: any;
        let onClose: any;
        let children: any;
    }
}
export default Modal;
