/**
 * Bootstrap-themed Autocomplete component.
 */
declare function Autocomplete({ options, onSelect, placeholder, value: initialValue }: {
    options?: any[];
    onSelect: any;
    placeholder: any;
    value?: string;
}): import("react/jsx-runtime").JSX.Element;
declare namespace Autocomplete {
    namespace propTypes {
        let options: any;
        let onSelect: any;
        let placeholder: any;
        let value: any;
    }
}
export default Autocomplete;
