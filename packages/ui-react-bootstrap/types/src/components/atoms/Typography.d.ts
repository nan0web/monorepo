declare function Typography({ variant, children, style, ...props }: {
    [x: string]: any;
    variant?: string;
    children: any;
    style: any;
}): import("react/jsx-runtime").JSX.Element;
declare namespace Typography {
    namespace propTypes {
        let variant: any;
        let children: any;
        let style: any;
    }
}
export default Typography;
