/**
 * Bootstrap-themed TreeView component.
 */
declare function TreeView({ data, onSelect, loader, mode }: {
    data?: any[];
    onSelect: any;
    loader: any;
    mode?: string;
}): import("react/jsx-runtime").JSX.Element;
declare namespace TreeView {
    namespace propTypes {
        let data: any;
        let onSelect: any;
        let loader: any;
        let mode: any;
    }
}
export default TreeView;
