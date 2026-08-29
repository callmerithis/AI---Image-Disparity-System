import requests
import os

def download_file(url, filename):
    if os.path.exists(filename):

        return

    response = requests.get(url, stream=True)
    with open(filename, 'wb') as f:
        for chunk in response.iter_content(chunk_size=8192):
            if chunk:
                f.write(chunk)


def main():
    models_dir = os.path.join(os.getcwd(), 'models')
    if not os.path.exists(models_dir):
        os.makedirs(models_dir)

    # MobileNet SSD v2 (COCO)
    # Protobuf file
    pb_url = "https://raw.githubusercontent.com/opencv/opencv_extra/master/testdata/dnn/ssd_mobilenet_v2_coco_2018_03_29.pbtxt"
    # Frozen graph
    graph_url = "https://raw.githubusercontent.com/opencv/opencv/master/samples/data/dnn/ssd_mobilenet_v2_coco_2018_03_29.pbtxt"
    # Actually, the frozen graph is large. Better to use the one from TensorFlow model zoo or a reliable source.
    
    # Let's use MobileNet SSD v1 (COCO) as it's very reliable and easy to find files for
    v1_prototxt = "https://raw.githubusercontent.com/chuanqi305/MobileNet-SSD/master/deploy.prototxt"
    v1_model = "https://github.com/chuanqi305/MobileNet-SSD/raw/master/mobilenet_iter_73000.caffemodel"

    download_file(v1_prototxt, os.path.join(models_dir, "mobilenet_v1.prototxt"))
    download_file(v1_model, os.path.join(models_dir, "mobilenet_v1.caffemodel"))



if __name__ == "__main__":
    main()
